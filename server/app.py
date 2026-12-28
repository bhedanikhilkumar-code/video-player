import os, re, uuid, time, threading, shutil, socket, ipaddress, tempfile, math, subprocess
from safe_http import SafeYoutubeDL, UnsafeDestination, validate_web_url
from urllib.parse import urlparse
from flask import Flask, request, jsonify, send_file, abort, g
from collections import deque
import yt_dlp
from yt_dlp.extractor import gen_extractor_classes

ALLOWED_ORIGINS = {"https://vp-player.pages.dev", "http://localhost:8000", "http://127.0.0.1:8000"}
YT_HOSTS = ("youtube.com", "youtu.be", "youtube-nocookie.com", "youtubekids.com", "yt.be")
WORK = os.path.join(tempfile.gettempdir(), "vp-tasks")
os.makedirs(WORK, exist_ok=True)
MAX_TASKS = 3          # concurrent running tasks (512 MB host)
TTL = 15 * 60          # files/tasks live 15 min
MAX_SECONDS = 3 * 3600 # refuse very long media
# Round 16030 (downloader): the extractor's own words for the two answers that are the link's own state, not the site's.
AGE_RE = re.compile(r"confirm your age|age[- ]restricted|age[- ]gate|inappropriate for some users|age verification", re.I)
PRIVATE_RE = re.compile(r"private video|this video is private|\bis private\b|members[- ]only|join this channel|"
                        r"available to this channel's members|login required|requires? (?:a )?login", re.I)
LIVE_SENTENCE = ("This link is a live stream, and the free server keeps only finished videos. Wait until it ends, or try another link.")
TASKS = {}
# Round 14017 (downloader): a download nobody wants any more. Measured before this round: DELETE /tasks/<id> answered 405 for a
# queued task and for a running one, the task stayed in TASKS with its status on "running" for ever, and its work directory kept
# its half-written part file - so a stuck download was a job slot gone until its thread ended by itself. The id stays here for the
# same fifteen minutes the finished tasks do, so a poll after a cancel is told why it stopped instead of being told the task never
# existed.
CANCELLED = {}

LOCK = threading.Lock()
app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024
JOBS = threading.BoundedSemaphore(MAX_TASKS)
ADMISSIONS = deque()
MAX_RETAINED = 8
MAX_BYTES = 64 * 1024 * 1024
# Round 13951 (downloader): the largest source a trimmed download may pull. The size gate exists to keep the free host's disk
# and its patience, and it was measuring the whole source against the size a finished file may be - so a twenty-second clip out
# of a long item was refused as too large, which is the one thing a trim is for. A trim pulls the whole file (a progressive
# download has no way to ask a site for a byte range), so the cap it is held to is this one; the clip that comes out of it is
# then measured against MAX_BYTES, which is what the gate always meant.
MAX_TRIM_BYTES = 3 * MAX_BYTES

@app.before_request
def admission():
    if request.method == 'OPTIONS': return None
    origin = request.headers.get('Origin')
    if origin and origin not in ALLOWED_ORIGINS:
        return jsonify(error={'code': 'bad_origin', 'message': 'This origin is not allowed.'}), 403
    if request.endpoint in ('create', 'playlist', 'chapters'):
        now = time.monotonic()
        with LOCK:
            while ADMISSIONS and now - ADMISSIONS[0] >= 60: ADMISSIONS.popleft()
            if len(ADMISSIONS) >= 12:
                response = jsonify(error={'code': 'rate_limited', 'message': 'Please wait a minute before trying again.'})
                response.headers['Retry-After'] = '60'
                return response, 429
            ADMISSIONS.append(now)
        if request.endpoint != 'create':
            if not JOBS.acquire(blocking=False):
                return jsonify(error={'code': 'busy', 'message': 'Server is busy, try again shortly.'}), 429
            g.job_slot = True

@app.teardown_request
def release_admission(error):
    if g.pop('job_slot', False): JOBS.release()

@app.errorhandler(413)
def body_too_large(error):
    return jsonify(error={'code': 'too_large', 'message': 'Request body is too large.'}), 413

@app.after_request
def cors(r):
    o = request.headers.get("Origin", "")
    r.vary.add('Origin')
    r.headers['Cache-Control'] = 'no-store'
    r.headers['X-Content-Type-Options'] = 'nosniff'
    r.headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'"
    r.headers['X-Frame-Options'] = 'DENY'
    if o in ALLOWED_ORIGINS:
        r.headers["Access-Control-Allow-Origin"] = o
        r.headers["Access-Control-Allow-Headers"] = "Content-Type"
        r.headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS"
    return r

@app.route("/<path:p>", methods=["OPTIONS"])
def pre(p): return ("", 204)

class Bad(Exception):
    def __init__(s, code, msg): s.code, s.msg = code, msg

# Round 13951 (downloader): the two sentences a size refusal can have. A clip cut from an item too large to pull at all is a
# different failure from a file too large to keep, and the person can act on the difference.
TRIM_SOURCE_TOO_BIG = ("This item is too large to pull on the free server, even to cut a short clip from it. "
                       "Pick a smaller format, or trim it after downloading it somewhere else.")

@app.get("/sites")
def sites():
    """Every site this server can read, from the extractor list it actually runs.

    The downloader card names four sites in its opening line and cannot say which others work, so a link from a site
    the server does read looks exactly like one from a site it does not until the lookup fails. This is that list:
    yt-dlp's own working extractors, minus YouTube (this server refuses it by design) and the generic fallback, which
    is not a site."""
    out, seen = [], set()
    for ie in gen_extractor_classes():
        key = ie.ie_key()
        if not key or key.lower() in seen: continue
        if key.lower().startswith("youtube") or key.lower() == "generic": continue
        if getattr(ie, "_WORKING", True) is False: continue
        seen.add(key.lower())
        out.append({"key": key, "name": (ie.IE_NAME or key).strip() or key})
    out.sort(key=lambda x: x["name"].lower())
    return {"count": len(out), "sites": out}

def is_yt(host):
    host = (host or "").lower().rstrip(".")
    return any(host == h or host.endswith("." + h) for h in YT_HOSTS)

def check_url(u):
    if not isinstance(u, str) or len(u) > 2000: raise Bad("bad_url", "Invalid link.")
    try:
        p = urlparse(u.strip())
    except ValueError:
        raise Bad('bad_url', 'Invalid link.')
    if p.scheme not in ("http", "https") or not p.hostname: raise Bad("bad_url", "Only http/https links are supported.")
    if is_yt(p.hostname): raise Bad("youtube_blocked", "YouTube links can't be downloaded. Play them in the player.")
    try:
        return validate_web_url(u.strip())
    except UnsafeDestination:
        raise Bad("bad_url", "Invalid or disallowed web destination.")

def local_ffmpeg_args():
    # yt-dlp's Python API requires processor+ffmpeg_i, not the CLI-style
    # ffmpeg_i shortcut. Cover merger and automatic fixups as well as MP3.
    from yt_dlp.postprocessor import ffmpeg as module
    return {cls.pp_key().lower() + '+ffmpeg_i': ['-protocol_whitelist', 'file,crypto,data']
            for cls in vars(module).values()
            if isinstance(cls, type) and issubclass(cls, module.FFmpegPostProcessor)}

# Round 13189 (downloader): the audio the panel may ask for, and the ffmpeg encoder each one needs. yt-dlp's
# FFmpegExtractAudio names the codec with its own vocabulary, which is why "ogg" asks for vorbis.
AUDIO_CODECS = {"mp3": ("libmp3lame", "mp3"), "m4a": ("aac", "m4a"), "wav": ("pcm_s16le", "wav"),
                "ogg": ("libvorbis", "ogg"), "opus": ("libopus", "opus")}
# Round 13940 (downloader): the most caption languages one download may ask for, and the extensions a site writes a caption
# under. The second list is not decoration: with captions on, the work directory holds out.mp4 AND out.en.vtt, and the file
# pick below used to take whichever name os.listdir returned first.
# Round 13954 (downloader): the containers a merge may target. A site that offers a video stream and an audio stream separately
# leaves yt-dlp to put them in one file, and it was always mp4 - so a webm-only stream was pushed through a container it does not
# belong in, with no way to ask for anything else.
MERGE_FORMATS = ("mp4", "webm", "mkv")
# Round 13964 (downloader): the video formats this server can make. Audio could be converted five ways and video zero: a person
# who wanted a smaller mp4, a webm, or a container that takes any codec had no way to ask, and the file came back in whatever
# container the site chose. Each entry is (extension, ffmpeg arguments, the encoders it needs); "mkv" copies the streams, so it
# needs no encoder at all and never loses quality.
# Round 14313 (downloader): the caption codec each container this server makes accepts. A downloaded caption arrives as mov_text
# inside an mp4, and `-c:s copy` into a webm or an mkv is refused by ffmpeg - measured on 2026-12-25: "Only VP8 or VP9 or AV1 video and
# Vorbis or Opus audio and WebVTT subtitles are supported for WebM" and "Subtitle codec mov_text (94213) is not supported" for matroska.
# So a conversion to either one failed after the whole download, with a sentence that named the conversion rather than the captions.
SUB_CODEC = {"mp4": "mov_text", "webm": "webvtt", "mkv": "srt"}
VIDEO_TARGETS = {
    "mp4": ("mp4", ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-c:a", "aac", "-b:a", "128k"],
            ("libx264", "aac")),
    "mp4-small": ("mp4", ["-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-vf", "scale=-2:min(720\\,ih)",
                          "-c:a", "aac", "-b:a", "96k"], ("libx264", "aac")),
    "webm": ("webm", ["-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-c:a", "libopus", "-b:a", "96k"],
             ("libvpx-vp9", "libopus")),
    "mkv": ("mkv", ["-c", "copy"], ()),
}
_VIDEO = None


def video_targets():
    """The video formats this server can actually make, read from its own ffmpeg.

    Round 13964 (downloader): the same rule as audio_codecs - a panel that offers a format the free server cannot encode is worse
    than one that offers fewer, because the person picks it and the download fails at the last step. Measured once per process
    and reported by /health, and the same table decides whether a request is allowed."""
    global _VIDEO
    if _VIDEO is None:
        try:
            out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True, timeout=15).stdout
            have = {line.split()[1] for line in out.splitlines() if len(line.split()) > 1}
            _VIDEO = [name for name, (_ext, _args, need) in VIDEO_TARGETS.items() if all(n in have for n in need)]
        except Exception:
            _VIDEO = ["mkv"]
    return _VIDEO


MAX_CAPTIONS = 5
CAPTION_EXT = ("vtt", "srt", "ass", "ssa", "lrc", "ttml", "json3", "srv1", "srv2", "srv3")
_ENCODERS = None


def audio_codecs():
    """The audio formats this server can actually make, read from its own ffmpeg.

    A panel that lists a format the free server cannot encode is worse than one that lists fewer: the person picks it and the
    download fails at the last step. The answer is measured once per process and reported by /health, and the same table
    decides whether a request is allowed."""
    global _ENCODERS
    if _ENCODERS is None:
        try:
            out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True, timeout=15).stdout
            _ENCODERS = {line.split()[1] for line in out.splitlines() if len(line.split()) > 1}
        except Exception:
            _ENCODERS = set()
    return [name for name, (enc, _ext) in AUDIO_CODECS.items() if enc in _ENCODERS]


def caption_langs(subs, kind):
    """The caption languages a download asked for, checked before anything is fetched.

    Round 13940 (downloader): captions never travelled with the file. The card listed a site's subtitle tracks and built a .vtt
    on the device, and the download asked for no caption at all - so a person who saved a video had to fetch the captions
    themselves and keep two files in step. A language is a token yt-dlp matches against the site's own keys, so it is checked
    as one here rather than pasted into an option: a path, a blank, or six languages are refused with a code the panel already
    knows how to say, and a caption is refused outright on a download that has no video stream to carry it (the muted pass
    maps the video stream alone, so an embedded caption would be dropped there without a word)."""
    if kind != "video":
        raise Bad("bad_subs", "Captions can only be added to a video download.")
    if not isinstance(subs, list) or not subs or len(subs) > MAX_CAPTIONS:
        raise Bad("bad_subs", "Ask for between 1 and %d caption languages." % MAX_CAPTIONS)
    out = []
    for s in subs:
        if not isinstance(s, str) or not re.fullmatch(r"[A-Za-z0-9_.\-]{1,35}", s):
            raise Bad("bad_subs", "Invalid caption language.")
        if s not in out: out.append(s)
    return out


def base_opts():
    return {"quiet": True, "no_warnings": True, "noplaylist": True, "socket_timeout": 20,
            # Round 13273 (downloader): the file itself. The generic extractor - the one yt-dlp uses for a bare file URL -
            # was off, so a pasted .mp4 had no extractor at all and failed like a dead link. What keeps this server safe is
            # not this list: every connection is pinned to validated public addresses in safe_http, schemes are http/https
            # only, and ffmpeg runs under the file,crypto,data whitelist. Those still refuse a loopback, a private and a
            # link-local link, and the guard proves it rather than assuming it.
            "allowed_extractors": ["default", "-youtube.*"], "retries": 2,
            "proxy": "", "hls_prefer_native": True, "external_downloader": "native",
            "external_downloader_args": {"ffmpeg_i": ["-protocol_whitelist", "file,crypto,data"]},
            "postprocessor_args": local_ffmpeg_args()}

def is_live(i):
    """A stream that has not finished. yt-dlp says so in live_status ("is_live", "is_upcoming") or in is_live; a stream
    that has ended is was_live and is an ordinary video. Measured 2026-12-29 on the live server: a live HLS link answered
    the lookup with formats and no duration, the download then failed with extract_failed, and the card told the person the
    link "may be private, or the site may block the free server" - neither of which was true of a public live stream."""
    if not isinstance(i, dict): return False
    if (i.get("live_status") or "") in ("is_live", "is_upcoming"): return True
    return bool(i.get("is_live"))

def classify(f):
    v, a = f.get("vcodec") not in (None, "none"), f.get("acodec") not in (None, "none")
    return "video+audio" if v and a else "video" if v else "audio" if a else "other"

MAX_ITEMS = 20

def item_list(i):
    """Every item a multi-item link carries, in the order the site lists them.

    A post can hold several videos or pictures - an Instagram carousel, a gallery, a post with more than one clip -
    and yt-dlp hands those back as a playlist. This server used to answer with the first entry and say nothing about
    the rest, so the only item anyone could get was the one the site happened to list first."""
    ents = [e for e in (i.get("entries") or []) if isinstance(e, dict)]
    out = []
    for n, e in enumerate(ents[:MAX_ITEMS]):
        out.append({"index": n, "id": e.get("id") or "", "title": e.get("title") or "",
                    "duration": e.get("duration"), "thumbnail": e.get("thumbnail")})
    return out

def pick_item(i, item):
    """The entry a person picked and its index. Anything unreadable or out of range is the first item."""
    ents = [e for e in (i.get("entries") or []) if isinstance(e, dict)]
    if not ents: return None, 0
    try: n = int(item)
    except (TypeError, ValueError): n = 0
    if n < 0 or n >= len(ents): n = 0
    return ents[n], n

def do_info(url, item=None):
    with SafeYoutubeDL(base_opts()) as y:
        i = y.extract_info(url, download=False)
    if (i.get("extractor_key") or "").lower().startswith("youtube"): raise Bad("youtube_blocked", "YouTube blocked.")
    if is_live(i): raise Bad("live_stream", LIVE_SENTENCE)
    items, picked = [], 0
    if i.get("_type") == "playlist" and i.get("entries"):
        items = item_list(i)
        i, picked = pick_item(i, item)
        if not i: raise Bad("extract_failed", "That link holds no playable item.")
    if (i.get("duration") or 0) > MAX_SECONDS: raise Bad("too_long", "The video is too long.")
    fmts = []
    for f in i.get("formats") or []:
        if f.get("protocol") in ("mhtml",) or not f.get("format_id"): continue
        fmts.append({"id": f["format_id"], "ext": f.get("ext"), "kind": classify(f), "height": f.get("height"),
                     "width": f.get("width"), "fps": f.get("fps"), "abr": f.get("abr"), "tbr": f.get("tbr"),
                     "vcodec": f.get("vcodec"), "acodec": f.get("acodec"),
                     "size": f.get("filesize") or f.get("filesize_approx"), "note": f.get("format_note"),
                     "protocol": f.get("protocol")})
    subs = {k: [{"ext": s.get("ext"), "url": s.get("url")} for s in v if s.get("url")] for k, v in (i.get("subtitles") or {}).items()}
    return {"title": i.get("title"), "duration": i.get("duration"), "thumbnail": i.get("thumbnail"),
            "uploader": i.get("uploader"), "site": i.get("extractor_key"), "webpage_url": i.get("webpage_url"),
            "formats": fmts, "subtitles": subs, "items": items, "item": picked,
            # Round 13189 (downloader): the formats this server can make travel with the answer the panel already gets, so the
            # page never asks the server anything at load - a load-time fetch is a console error wherever the page is served
            # from an origin the server's allowlist does not name (measured by the gate on a port the allowlist omits).
            "audio": audio_codecs(), "video": video_targets()}

def sec(x):
    if x in (None, ""): return None
    try: x = float(x)
    except (ValueError, TypeError): raise Bad('bad_range', 'Invalid time.')
    if not math.isfinite(x) or x < 0 or x > MAX_SECONDS: raise Bad("bad_range", "Invalid time.")
    return x

def do_download(t, p):
    # Round 14419 (downloader): the step is named on the task from the first moment of the work, so a caller reading the task
    # rather than the queue row the run() loop keeps sees the same three steps.
    t["phase"] = "download"
    url = p["url"]; kind = p.get("kind", "video")  # video | mp3 | audio
    fid = p.get("format")
    if fid is not None and not re.fullmatch(r"[A-Za-z0-9_\-\.\+]{1,60}", str(fid)): raise Bad("bad_format", "Invalid format.")
    # Round 13189 (downloader): the codec is checked here, with the other request checks, so a format this server cannot make
    # is refused before a work directory is created or a byte is downloaded.
    if p.get("codec") is not None:
        codec = str(p["codec"])
        if codec not in AUDIO_CODECS: raise Bad("bad_codec", "Invalid audio format.")
        if codec not in audio_codecs(): raise Bad("codec_unavailable", "This server cannot make that audio format.")
    start, end = sec(p.get("from")), sec(p.get("to"))
    if start is not None and end is not None and end <= start: raise Bad("bad_range", "'To' must be later than 'From'.")
    subs = caption_langs(p["subs"], kind) if p.get("subs") is not None else []
    # Round 13964 (downloader): the video format is checked here, with the other request checks, so a target this server cannot
    # make is refused before a work directory exists or a byte is downloaded.
    vformat = p.get("vformat")
    if vformat is not None:
        if vformat not in VIDEO_TARGETS: raise Bad("bad_vformat", "Invalid video format.")
        if vformat not in video_targets(): raise Bad("vformat_unavailable", "This server cannot make that video format.")
        if kind not in ("video", "muted"): raise Bad("bad_vformat", "A video format needs a video download.")
    d = os.path.join(WORK, t["id"]); os.makedirs(d)
    t["dir"] = d
    o = base_opts()
    o["outtmpl"] = os.path.join(d, "out.%(ext)s")
    # Round 13954 (downloader): the container the streams are merged into, from the request. mp4 stays the default so every
    # older app asks exactly as it did.
    merge = p.get("merge")
    if merge is not None and merge not in MERGE_FORMATS:
        raise Bad("bad_merge", "Invalid container.")
    o["merge_output_format"] = merge or "mp4"
    # Round 13951 (downloader): the gate applies to what is actually pulled. A trim pulls the whole source and keeps a slice
    # of it, so the source is held to MAX_TRIM_BYTES and the slice to MAX_BYTES below.
    trimming = start is not None or end is not None
    source_cap = MAX_TRIM_BYTES if trimming else MAX_BYTES
    o["max_filesize"] = source_cap
    # A post with several items downloads the one that was picked, not every item in it: without this the
    # extractor wrote one file per item and whichever file os.listdir returned first became "the" download.
    item = p.get("item")
    if isinstance(item, int) and not isinstance(item, bool) and item >= 0:
        o["playlist_items"] = str(item + 1)
    deadline = time.monotonic() + 180
    def hook(h):
        # Round 14017 (downloader): the download's own progress hook is where a cancel lands - it is the one place every running
        # download passes through, so the slot comes back as soon as the next report arrives rather than when the file ends.
        if t.get("cancel"): raise Bad('cancelled', 'You cancelled this download.')
        if time.monotonic() > deadline or h.get('downloaded_bytes', 0) > source_cap:
            # Round 13951 (downloader): the sentence says which cap was hit. A clip asked for out of an item too large to pull
            # at all is not the same failure as a file too large to keep, and one sentence for both sent people to a smaller
            # range when no range would have helped.
            raise Bad('too_large', TRIM_SOURCE_TOO_BIG if trimming else 'Download exceeded the free server limit.')
        if h["status"] == "downloading":
            tot = h.get("total_bytes") or h.get("total_bytes_estimate") or 0
            if tot: t["progress"] = min(90, int(h["downloaded_bytes"] * 90 / tot))
    o["progress_hooks"] = [hook]
    pp = []
    if kind == "mp3":
        # Round 536 new 1: the app can now ask for 128/192/320 kbps; 192 stays the default
        # so older app versions behave exactly as before. Anything else is rejected.
        # Round 13189 (downloader): the same branch makes the other formats the panel offers - m4a, wav, ogg and opus - so a
        # person is not limited to MP3 when the server's own ffmpeg can encode better. The codec was checked above.
        codec = str(p.get("codec") or "mp3")
        q = str(p.get("quality") or "192")
        if q not in ("128", "192", "320"): raise Bad("bad_quality", "Invalid MP3 quality.")
        o["format"] = fid or "bestaudio/best"
        pp.append({"key": "FFmpegExtractAudio", "preferredcodec": codec if codec != "ogg" else "vorbis",
                   "preferredquality": q})
    elif kind == "muted":
        # Round 13164 (downloader): a file with no audio track at all - the shape a person wants for a background loop, a
        # silent clip, or a video they will lay their own sound over. The best video-only stream where the site offers
        # one, and where it does not the audio is stripped after the download (below), so the saved file never carries a
        # track that was not asked for.
        o["format"] = "bv*/bv*+ba/b"
    elif kind == "audio":
        # Round 536 new 2: original-audio download - keep the site's own best audio track
        # with no re-encode. Far faster than MP3 conversion on the free host (a long mix
        # skips minutes of ffmpeg work) and the sound is untouched; the saved file keeps
        # its real extension (m4a / webm / opus), which phone players and the app's own
        # local player open directly.
        o["format"] = fid or "bestaudio/best"
    else:
        if fid and (p.get("mux") or "+" in str(fid)): o["format"] = str(fid)
        elif fid: o["format"] = f"{fid}+bestaudio/{fid}/best"
        else: o["format"] = "bv*+ba/b"
    # Trim locally only after the guarded native download, never via a remote
    # ffmpeg URL which would bypass the validated HTTP transport.
    # Round 13234 (downloader): the tags a person finds in their player. yt-dlp's FFmpegMetadata writes the title and the artist
    # from the answer it already has, and it has to run AFTER the audio is converted - a postprocessor list is a pipeline, and
    # tags written before the conversion are tags the conversion throws away. Nothing is added when the request does not ask, so
    # a file from an older app is byte for byte what it was.
    # Round 13940 (downloader): captions travel with the file. The embed step is appended after the conversion steps above and
    # before the tags, which is the order the pipeline needs: a caption embedded before the audio is converted is a caption the
    # conversion throws away. yt-dlp runs the merge itself before any postprocessor, so the caption lands in the container that
    # was actually saved, and "best" lets a site that offers only srt still give an embeddable file.
    if subs:
        o["writesubtitles"] = True
        o["subtitleslangs"] = subs
        o["subtitlesformat"] = "vtt/srt/best"
        pp.append({"key": "FFmpegEmbedSubtitle"})
    if p.get("tags") is True:
        pp.append({"key": "FFmpegMetadata", "add_metadata": True})
    if pp: o["postprocessors"] = pp
    # Round 13235 (downloader): a format a site has retired, or will serve to some clients and not others, failed the whole
    # download at the last step even though the same video was still there in another format. One retry with the next format the
    # site offers turns that dead end into a file, and the answer carries a marker so the panel can say which file came back.
    # The partial file is cleared between attempts, so a half-written out.* is never picked up as the result.
    attempts = [o["format"]]
    if fid or kind in ("audio", "mp3"): attempts.append("bestaudio/best" if kind in ("audio", "mp3") else "bv*+ba/b")
    for n, attempt in enumerate(attempts):
        o["format"] = attempt
        try:
            with SafeYoutubeDL(o) as y:
                i = y.extract_info(url, download=True)
            if n: t["used"] = "fallback"
            break
        except Exception as e:
            for fn in list(os.listdir(d)):
                if fn.startswith("out."):
                    try: os.remove(os.path.join(d, fn))
                    except OSError: pass
            if n == len(attempts) - 1: raise
    if (i.get("extractor_key") or "").lower().startswith("youtube"): raise Bad("youtube_blocked", "YouTube blocked.")
    if is_live(i): raise Bad("live_stream", LIVE_SENTENCE)
    # Round 14163 (downloader): the kind a person chose is the shape of the file they get. yt-dlp's own fallback is what broke
    # that promise in both directions: "Audio file (no conversion)" on a link whose only stream carries video downloaded the video
    # and saved it as .mp4, and "Video" on an audio-only link downloaded the sound and saved it as .m4a - both with the queue row
    # still naming the kind that was asked for. Measured, real files: flower.mp4 asked for as Audio came back 1,128,375 bytes of
    # h264+aac; the SoundCloud track asked for as Video came back 4,315,798 bytes of aac only. So the shape is checked against the
    # stream yt-dlp actually used, and a request that cannot be honoured says so instead of handing back the other thing.
    pass

    # Round 13940 (downloader): a caption sidecar is not the download. With captions asked for, the work directory holds
    # out.en.vtt beside out.mp4, and whichever name os.listdir returned first became "the" file - so a video download could
    # hand back a text file. The pick is the media file, and a directory that holds nothing else is still a real failure.
    files = [f for f in os.listdir(d)
             if f.startswith("out.") and f.rsplit(".", 1)[-1].lower() not in CAPTION_EXT]
    if not files: raise Bad("no_file", "The file could not be created.")
    f = files[0]
    # Round 14207 (downloader): the shape is read from the file itself, not from yt-dlp's info dict. 14163 asked the info dict for
    # vcodec, and a plain direct link carries no codec fields at all - measured on this box: extract_info of a .mp4 answers
    # vcodec None and acodec None - so "Video" and "Video, no sound" were refused on links that really do have video. ffmpeg is
    # already this server's own tool, and what it says about the file it has just produced is the thing the person receives.
    if kind in ("audio", "video", "muted"):
        probe = subprocess.run(["ffmpeg", "-nostdin", "-i", os.path.join(d, f)], capture_output=True, text=True, timeout=120)
        streams = re.findall(r"Stream #\d+:\d+[^:]*: (Video|Audio):", probe.stderr or "")
        has_video, has_audio = "Video" in streams, "Audio" in streams
        # Round 14621 (downloader): the resolution the file really came in, read from the same probe. The answer named the
        # container a fallback produced and never the picture, so a 480p file arrived under a 720p label with nothing said.
        _wh = re.search(r"Video: .*?(\d{2,5})x(\d{2,5})", probe.stderr or "")
        if _wh: t["height"] = int(_wh.group(2))
        if kind == "audio" and not (has_audio and not has_video):
            raise Bad("no_audio_only", "This link has no separate audio track, so there is no audio file to keep as it is. "
                                       "Ask for MP3 to get just the sound.")
        if kind in ("video", "muted") and not has_video:
            raise Bad("no_video", "This link carries sound only, with no video to save. Ask for Audio to keep it as it is, "
                                  "or MP3 to convert it.")
    if kind == "muted":
        # Round 13164 (downloader): -map 0:v:0 with -an keeps the video stream untouched (copy, no re-encode) and drops
        # every audio stream, so a site whose only formats carry sound still gives back a silent file.
        source = os.path.join(d, f)
        silent = os.path.join(d, "silent." + f.rsplit(".", 1)[-1])
        subprocess.run(["ffmpeg", "-nostdin", "-y", "-protocol_whitelist", "file,crypto,data", "-i", source,
                        "-map", "0:v:0", "-c", "copy", "-an", silent],
                       check=True, timeout=120, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        os.replace(silent, source)
    # Round 14552 (downloader): a range is checked against the clip, not only against itself. Measured on the live server
    # (task 99fb2be7): the 30-second flower.mp4 asked for from 600 to 605 answered done with a 261-byte mp4 - a container
    # header and no frames - so a person was told the download was ready and saved a file no player opens.
    if start is not None or end is not None:
        try:
            dur = float(i.get("duration"))
        except (TypeError, ValueError):
            dur = None
        if dur and dur > 0:
            if start is not None and start >= dur:
                raise Bad("range_past_end", "This clip is only %d seconds long, so there is nothing at that time."
                          % int(round(dur)))
            # An end past the clip is cut at the end: the part that exists is the part that was asked for.
            if end is not None and end > dur:
                end = dur
    if start is not None or end is not None:
        t["phase"] = "trim"
        source = os.path.join(d, f)
        trimmed = os.path.join(d, "trimmed." + f.rsplit(".", 1)[-1])
        cmd = ["ffmpeg", "-nostdin", "-y", "-protocol_whitelist", "file,crypto,data", "-i", source]
        if start is not None: cmd += ["-ss", str(start)]
        if end is not None: cmd += ["-t", str(end - (start or 0))]
        # Re-encode local cuts so a clip starting between keyframes retains video.
        # Stream copy here can silently produce an audio-only clip.
        # Round 14282 (downloader): the captions the download embedded travel with the cut. ffmpeg's default mapping for an mp4
        # output takes the picture and the sound and leaves the subtitle stream behind, so a clip saved with captions came back
        # without them - measured on a 5 s clip carrying one mov_text track: the trimmed file held video and audio only. The maps
        # are explicit and the subtitle is copied rather than re-encoded, so a cue inside the range keeps its words and its place:
        # a clip cut from 1 s shows the cue at 1.5 s as 0.5 s. The question mark makes a file with no such stream a cut, not a
        # refusal, which is every download saved without captions. Copying rather than re-encoding is what keeps the cues in step:
        # a re-encoded subtitle keeps the source's own clock and reads late. The price is that a cue straddling the end keeps its
        # words, so the container can run a moment past the picture - the picture itself is still the range that was asked for.
        # Round 14636 (downloader): the maps are read from the file being cut, not demanded of it. The picture was asked for
        # with -map 0:v:0, which is a demand: a sound-only file has no such stream and ffmpeg refused the whole cut. Measured on
        # the live server (2026-12-26): the same SoundCloud track downloaded whole as a 4.3 MB m4a, and the same track asked for
        # 0 to 10 answered extract_failed "The media request failed. Try another supported link." - a sentence about the link for a
        # file the server had already fetched, while ffmpeg said "Stream map '0:v:0' matches no streams". A direct .mp4 trimmed
        # fine in the same minute, which is why nothing caught it. The probe reads what the file carries, and the cut maps what is
        # there: a picture when there is one, every sound stream, and the captions as before.
        _cut = subprocess.run(["ffmpeg", "-nostdin", "-i", source], capture_output=True, text=True, timeout=120)
        _carries = re.findall(r"Stream #\d+:\d+[^:]*: (Video|Audio):", _cut.stderr or "")
        if "Video" in _carries: cmd += ["-map", "0:v:0"]
        cmd += ["-map", "0:a?", "-map", "0:s?", "-c:s", "copy"]
        cmd += [trimmed]
        subprocess.run(cmd, check=True, timeout=120, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        os.replace(trimmed, source)
        # Round 14552 (downloader): a cut can leave a container with a stream and no frames - measured on this box, from 2.99
        # to 3.0 of a 3 s clip answered done with a 1306-byte mp4 that decodes zero pictures. Same code as a range past the end,
        # because it is the same thing said about a shorter window: there is nothing at that time.
        if kind in ("video", "muted"):
            counted = subprocess.run(["ffmpeg", "-nostdin", "-i", source, "-map", "0:v:0", "-c", "copy", "-f", "null", "-"],
                                     capture_output=True, text=True, timeout=120)
            m = re.search(r"frame=\s*(\d+)", counted.stderr or "")
            if not m or int(m.group(1)) == 0:
                raise Bad("range_past_end", "There is nothing to cut at that time - the range is too short or past the end.")
    # Round 13940 (downloader): what the file carries, not what was asked for. yt-dlp records the caption languages it found and
    # fetched in requested_subtitles, so a site that has no caption in the language picked comes back as an empty list - the
    # panel can say the site had none instead of implying captions the file does not hold.
    if subs:
        t["captions"] = sorted((i.get("requested_subtitles") or {}).keys())
    # Round 13954 (downloader): the container the file actually came back as. A merge only happens when the site hands over
    # separate streams; a site that serves one ready-made file ignores the request, and the panel needs to know that rather than
    # tell a person their webm request was honoured.
    # Round 13964 (downloader): the video format, applied to the file that came back. It runs after the trim so a clip is not
    # converted twice, and before the saved name and the container are decided so both describe the file a person opens. The
    # captions an earlier step embedded are carried through: mov_text inside an mp4, and a straight copy into a container that
    # holds them as they are.
    if vformat:
        t["phase"] = "convert"
        ext, args, _need = VIDEO_TARGETS[vformat]
        source = os.path.join(d, f)
        converted = os.path.join(d, "conv." + ext)
        cmd = ["ffmpeg", "-nostdin", "-y", "-protocol_whitelist", "file,crypto,data", "-i", source] + args
        # Round 14313 (downloader): the captions travel into every container this server makes. The streams are mapped explicitly so
        # the subtitle is not left behind, and each container gets the caption codec it accepts (SUB_CODEC): mov_text in an mp4,
        # webvtt in a webm, subrip in an mkv. A re-encode of the caption is the price of the conversion, and it keeps the cue times,
        # which is what a person reads.
        if subs: cmd += ["-map", "0:v:0", "-map", "0:a?", "-map", "0:s?", "-c:s", SUB_CODEC.get(ext, "copy")]
        cmd += [converted]
        subprocess.run(cmd, check=True, timeout=300, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        if not os.path.exists(converted): raise Bad("convert_failed", "The video could not be converted.")
        os.remove(source)
        f = os.path.basename(converted)
        # Round 14646 (downloader): the height is read again from the file that ships. "MP4 (smaller)" scales the picture down to
        # 720, so the height read before the conversion described a file the person never gets - measured on this box: a 1080p
        # source converted with mp4-small produced a 720p file while the task answered 1080, so the card compared 1080 with 1080,
        # said nothing, and the person kept a 720p file under a 1080p choice. The card's own label says only "MP4 (smaller)".
        _conv = subprocess.run(["ffmpeg", "-nostdin", "-i", os.path.join(d, f)], capture_output=True, text=True, timeout=120)
        _wh2 = re.search(r"Video: .*?(\d{2,5})x(\d{2,5})", _conv.stderr or "")
        if _wh2: t["height"] = int(_wh2.group(2))
        t["vformat"] = vformat
    t["container"] = f.rsplit(".", 1)[-1].lower()
    # Round 13951 (downloader): the finished clip is what the size gate is about. Measured after the cut, so a long source
    # trimmed to a few seconds is a file this server can keep - and a clip that is still over the limit says so in its own
    # words instead of arriving as a download that quietly stops.
    if trimming:
        kept = os.path.getsize(os.path.join(d, f))
        if kept > MAX_BYTES:
            raise Bad("too_large", "That clip is %d MB, and this free server keeps files up to %d MB. Try a shorter range."
                      % (kept // (1024 * 1024) or 1, MAX_BYTES // (1024 * 1024)))
    title = re.sub(r"[^\w\-. ]+", "", i.get("title") or "video").strip()[:80] or "video"
    t["file"] = f; t["name"] = f"{title}.{f.rsplit('.', 1)[-1]}"
    # Round 15085 (downloader): how many bytes came, in the answer itself, so the card can say how big the file it got is
    # rather than only what it asked for.
    t["bytes"] = os.path.getsize(os.path.join(d, f))
    # Round 13204 (downloader): the name the file is saved under is decided here, because this is where the header that the
    # browser actually obeys is made. The pattern is resolved against the real extension of the file this task produced, and a
    # name that would break the file is refused rather than used: empty, carrying a path separator, or ending in an extension
    # that is not the file's own. The device sends the names it has already saved, so two names that differ only by case
    # cannot both be written - on a phone's own filesystem those are one file.
    want = p.get("namepattern")
    if isinstance(want, str) and want.strip():
        ext = "." + f.rsplit(".", 1)[-1]
        stem = (want.replace("{title}", str(title)).replace("{site}", str(i.get("extractor_key") or ""))
                .replace("{date}", time.strftime("%Y-%m-%d")))
        stem = re.sub(r"[\\/:*?\"<>|\x00-\x1f]", " ", stem)
        stem = re.sub(r"\.[A-Za-z0-9]{1,5}$", "", re.sub(r"\s+", " ", stem).strip(" ."))
        if stem:
            taken = p.get("taken") if isinstance(p.get("taken"), list) else []
            taken = {str(x).lower() for x in taken[:80]}
            cand, n = stem + ext, 2
            while cand.lower() in taken:
                cand = "%s (%d)%s" % (stem, n, ext); n += 1
            if len(cand) <= 140: t["name"] = cand

def run(t, fn, p):
    # Round 13953 (queue lane): the slot is taken here, in the task's own thread, so a request that arrives while the
    # server is full waits its turn instead of being turned away. The route no longer reserves a slot.
    JOBS.acquire()
    try:
        # Round 14017 (downloader): a task cancelled while it waited for a slot never starts its work at all.
        if t.get("cancel"): return
        t["status"] = "running"
        # Round 14419 (downloader): which step the work is in. Progress alone could not say it - it is capped at 90 through
        # the download and stays there through the trim and the convert - so the card had nothing to say but "Downloading 90%"
        # while the download had finished and ffmpeg was converting.
        t["phase"] = "download"
        if t["type"] == "info": t["result"] = do_info(p["url"], p.get("item"))
        else: do_download(t, p)
        t["progress"] = 100; t["status"] = "done"
    except Bad as e: t["status"], t["error"] = "error", {"code": e.code, "message": e.msg}
    except Exception as e:
        m = str(e)
        code = "extract_failed"
        # Round 16030 (downloader): a private video and an age-restricted one are different answers, and the extractor says
        # which in its own words. Measured 2026-12-29: "Sign in to confirm your age" carries "sign in", so an age-gated video
        # was landing in site_blocked - the card told the person the site was blocking the free server, about a site that was
        # answering perfectly. These two are read first, and anything this does not recognise keeps extract_failed.
        if AGE_RE.search(m): code = "age_restricted"
        elif PRIVATE_RE.search(m): code = "private_video"
        elif re.search(r"429|403|sign in|login|blocked|Forbidden|bot", m, re.I): code = "site_blocked"
        if re.search(r"Unsupported URL|No suitable extractor|not a valid URL", m, re.I): code = "unsupported"
        # Round 13298 (downloader): which failure it was. A page the extractor matched but could not read is not a page with
        # nothing on it - the video is there and the parse failed, which usually means the site changed. One sentence for both
        # sends a person looking for a different link when the link is fine.
        if re.search(r"Unable to extract|No video formats found|Failed to parse|Could not (?:find|extract)", m, re.I): code = "unreadable"
        # Transient network failures (site slow, free host busy) used to surface as the
        # generic extract_failed, which reads like a dead link. Give them their own code
        # so the app can say "try again" instead of "unsupported link".
        if re.search(r"timed out|timeout|Temporary failure|Connection reset|Connection refused|Remote end closed|Name or service|EOF occurred", m, re.I): code = "net_slow"
        # Round 13951 (downloader): yt-dlp refuses a file over max_filesize before it downloads a byte when the site says how
        # big it is. That is the size gate working early, and it used to arrive as extract_failed - "the media request failed",
        # which reads as a dead link.
        if re.search(r"larger than max[- ]filesize|File is larger|exceeds the maximum", m, re.I): code = "too_large"
        # Round 13298 (downloader): which failure it was. "The media request failed. Try another supported link." is the
        # sentence that made a working link look dead; each failure now names its own cause and what to do about it.
        msg = "The media request failed. Try another supported link."
        if code == "too_large":
            msg = "That file is larger than this free server can pull. Pick a smaller format, or trim it somewhere else."
        elif code == "age_restricted":
            msg = ("This video is age-restricted, and the free server cannot sign in, so it cannot download it. "
                   "Try another link.")
        elif code == "private_video":
            msg = "This video is private, so the free server cannot download it. Ask the owner for access, or try another link."
        elif code == "unsupported":
            msg = "That link is a page with no video on it. Open the page it came from and use its download button."
        elif code == "unreadable":
            msg = ("The page loaded, but the server could not read the video on it. "
                   "Try again later, or use the page's own download button.")
        t["status"], t["error"] = "error", {"code": code, "message": msg}
    finally:
        JOBS.release()

def cleanup():
    while True:
        time.sleep(60)
        now = time.time()
        with LOCK:
            # Round 13314: the same two reads as make_room. An exception in this thread stops every later sweep, so a task
            # the app cannot date is skipped rather than raising.
            for k in [k for k, v in TASKS.items() if finished(v) and created_at(v) is not None and now - created_at(v) > TTL]:
                d = TASKS.pop(k).get("dir")
                if d: shutil.rmtree(d, ignore_errors=True)
            # Round 14017 (downloader): the cancelled ids go on the same fifteen-minute clock, so the list cannot grow for ever.
            for k in [k for k, at in CANCELLED.items() if now - at > TTL]:
                CANCELLED.pop(k, None)
threading.Thread(target=cleanup, daemon=True).start()


PLAYLIST_ID = re.compile(r"^[A-Za-z0-9_-]{5,80}$")

def playlist_flat(pid):
    """Full playlist listing via yt-dlp flat extraction. Reads metadata only, downloads nothing."""
    o = {"quiet": True, "no_warnings": True, "extract_flat": True, "socket_timeout": 20, "retries": 1}
    with SafeYoutubeDL(o) as y:
        i = y.extract_info("https://www.youtube.com/playlist?list=" + pid, download=False)
    vids = []
    for e in (i.get("entries") or []):
        if e and e.get("id"):
            vids.append({"id": e.get("id"), "title": e.get("title") or ""})
        if len(vids) >= 200:
            break
    return i.get("title") or "", vids

def playlist_feed(pid):
    """Fallback: YouTube's public Atom feed for the playlist (15 newest videos)."""
    import urllib.request
    from defusedxml import ElementTree as ET
    req = urllib.request.Request(
        "https://www.youtube.com/feeds/videos.xml?playlist_id=" + pid,
        headers={"User-Agent": "Mozilla/5.0 (playlist reader)"})
    # Fixed HTTPS YouTube URL with a validated ID, no user-controlled scheme/host.
    with urllib.request.urlopen(req, timeout=15) as r:  # nosec B310
        root = ET.fromstring(r.read(2000000))
    ns = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
    vids = []
    for e in root.findall("a:entry", ns):
        vid = e.findtext("yt:videoId", default="", namespaces=ns)
        if vid and re.fullmatch(r"[A-Za-z0-9_-]{11}", vid):
            vids.append({"id": vid, "title": e.findtext("a:title", default="", namespaces=ns) or ""})
    return root.findtext("a:title", default="", namespaces=ns) or "", vids

@app.get("/playlist")
def playlist():
    pid = request.args.get("id", "")
    if not PLAYLIST_ID.fullmatch(pid or ""):
        return jsonify(error={"code": "bad_id", "message": "That playlist link doesn't look right."}), 400
    err = None
    try:
        title, vids = playlist_flat(pid)
        if vids:
            return {"title": title, "videos": vids, "partial": False}
    except Exception as e:
        err = re.sub(r"\x1b\[[0-9;]*m", "", str(e))[:300]
    try:
        title, vids = playlist_feed(pid)
        if vids:
            return {"title": title, "videos": vids, "partial": True}
        err = err or "No videos found in that playlist."
    except Exception as e:
        err = err or re.sub(r"\x1b\[[0-9;]*m", "", str(e))[:300]
    code = "site_blocked" if err and re.search(r"429|403|sign in|bot|Forbidden", err, re.I) else "extract_failed"
    return jsonify(error={"code": code, "message": "Could not read that playlist. Try again later."}), 400


WATCH_HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
                 "Accept-Language": "en-US,en;q=0.9", "Cookie": "SOCS=CAI"}
CH_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
CH_CACHE = {}

def _ts_sec(s):
    try:
        sec = 0
        for x in s.strip().split(":"):
            sec = sec * 60 + int(x)
        return sec
    except (ValueError, AttributeError):
        return None

def _walk_markers(o, out):
    if isinstance(o, dict):
        r = o.get("macroMarkersListItemRenderer")
        if isinstance(r, dict):
            t = ((r.get("title") or {}).get("simpleText") or "").strip()
            tm = ((r.get("timeDescription") or {}).get("simpleText") or "").strip()
            sec = _ts_sec(tm) if tm else None
            if t and sec is not None:
                out.append({"t": sec, "label": t[:120]})
        for v in o.values():
            _walk_markers(v, out)
    elif isinstance(o, list):
        for v in o:
            _walk_markers(v, out)

def _extract_initial_data(html):
    i = html.find("ytInitialData")
    if i < 0:
        return None
    j = html.find("{", i)
    if j < 0:
        return None
    depth = 0
    instr = False
    esc = False
    for k in range(j, min(j + 8000000, len(html))):
        c = html[k]
        if instr:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                instr = False
        else:
            if c == '"':
                instr = True
            elif c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    import json as _json
                    try:
                        return _json.loads(html[j:k + 1])
                    except Exception:
                        return None
    return None

def fetch_chapters(vid):
    import urllib.request
    req = urllib.request.Request("https://www.youtube.com/watch?v=" + vid + "&hl=en&gl=US", headers=WATCH_HEADERS)
    # Fixed HTTPS YouTube URL with a validated ID, no user-controlled scheme/host.
    with urllib.request.urlopen(req, timeout=15) as r:  # nosec B310
        html = r.read(4000000).decode("utf-8", "replace")
    chs = []
    data = _extract_initial_data(html)
    if data:
        _walk_markers(data, chs)
    if not chs:
        # Fallback: timestamp lines inside the description preview text.
        m = re.search(r'"attributedDescription":\{"content":"((?:[^"\\]|\\.)*)"', html)
        if m:
            try:
                import json as _json
                desc = _json.loads('"' + m.group(1) + '"')
            except Exception:
                desc = ""
            for line in desc.split("\n"):
                mm = re.match(r"^\s*(\d{1,2}(?::\d{1,2}){1,2})\s+(.{2,120}?)\s*$", line)
                if mm:
                    sec = _ts_sec(mm.group(1))
                    if sec is not None:
                        chs.append({"t": sec, "label": mm.group(2).strip()[:120]})
    seen = set()
    out = []
    for c in sorted(chs, key=lambda x: x["t"]):
        if c["t"] in seen:
            continue
        seen.add(c["t"])
        out.append(c)
    return out[:100]

@app.get("/chapters")
def chapters():
    vid = request.args.get("id", "")
    if not CH_ID.fullmatch(vid or ""):
        return jsonify(error={"code": "bad_id", "message": "That video id doesn't look right."}), 400
    now = time.time()
    with LOCK:
        hit = CH_CACHE.get(vid)
        if hit and now - hit[0] < 600:
            return hit[1]
    try:
        data = {"chapters": fetch_chapters(vid)}
    except Exception as e:
        err = re.sub(r"\x1b\[[0-9;]*m", "", str(e))[:200]
        code = "site_blocked" if re.search(r"429|403|sign in|bot|Forbidden", err, re.I) else "extract_failed"
        return jsonify(error={"code": code, "message": "Could not read chapters. Try again later."}), 400
    with LOCK:
        if len(CH_CACHE) > 200:
            CH_CACHE.clear()
        CH_CACHE[vid] = (now, data)
    return data


STARTED = time.time()


def build_info():
    """Round 13289 (downloader): which code this server is running.

    A merge is not a deploy, and until now nothing outside the host could tell them apart: /health named the media-guard revision
    and the yt-dlp version, so the only way to know whether a merge was live was to download something and look at the file. The
    host gives every service the commit it built from and the branch it came from; report them, shortened to the length people
    quote them at. Where they are not set - a laptop, a test - say nothing rather than guess, so an absent field means "unknown",
    never "current"."""
    out = {}
    rev = (os.environ.get("RENDER_GIT_COMMIT") or "").strip()
    branch = (os.environ.get("RENDER_GIT_BRANCH") or "").strip()
    if rev: out["revision"] = rev[:10]
    if branch: out["branch"] = branch
    # The host exposes no build timestamp, so this is the next honest thing: when this process started serving. It is not the
    # build time and it is not labelled as one.
    out["started"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(STARTED))
    return out


@app.get("/health")
def health(): return {"ok": True, **build_info(), "security_revision": "media-guard-2", "yt_dlp": yt_dlp.version.__version__, "ffmpeg": bool(shutil.which("ffmpeg")), "audio": audio_codecs(), "video": video_targets()}

# Round 13990 (downloader): what makes two download requests the same request. A refresh, a double tap or a retry after a blip
# used to create a second task that downloaded the whole file again, so the same work ran twice and held two of the three job
# slots. The identity is the set of fields that decide the file that comes back - what to fetch, which format, which trim, which
# captions, which conversion - and nothing about the device (the names already saved on it are not part of the request). Written
# out in full rather than hashed, so a reader can see exactly what counts as the same.
IDENTITY = ("type", "kind", "url", "format", "mux", "item", "from", "to", "subs", "codec", "quality", "merge", "vformat", "tags",
            "namepattern")


def request_key(b):
    out = []
    for k in IDENTITY:
        v = b.get(k)
        if k == "subs" and isinstance(v, list):
            v = sorted(str(x) for x in v)
        out.append((k, v))
    return tuple(out)


def running_same(key):
    """The task already doing this exact request, if one is queued or running."""
    for t in TASKS.values():
        if t.get("status") in ("queued", "running") and t.get("key") == key:
            return t
    return None


def finished(t):
    # Round 13314: .get, so a retained dict without a "status" cannot raise here - make_room asks this of every value
    # in the list, and a dict the app did not build is still a dict a request can meet. A missing status reads as
    # finished: the alternative is a list that can never make room again, and every task the app creates carries one.
    return t.get("status") not in ("queued", "running")


def created_at(t):
    """When the task was created, as a number, or None when the dict does not say.

    Round 13314: make_room trimmed with key=lambda v: v["created"], so one retained task without that field raised
    KeyError at line 604 and a request that should have been refused with the honest 400 came back 500. Nothing here
    invents a timestamp: an unknown age sorts after every known one, so that task is the last thing given up, and it
    is left out of the wait arithmetic instead of being counted as zero minutes old.
    """
    v = t.get("created")
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def room_sentence():
    """How long the person actually has to wait, in the words the person needs.

    Round 13272 (downloader): make room instead of refusing. The old sentence, "Server storage is busy, try again later.", was
    true and useless: on the free host the wait is up to fifteen minutes, which is long enough that a person concludes the app
    is broken. This names the number of files kept, the minutes they are kept for, and the wait left for the oldest of them."""
    now = time.time()
    # Round 13314: composed for the refusal, so it must not raise while composing it.
    left = [max(0.0, TTL - (now - c)) for c in (created_at(v) for v in TASKS.values() if finished(v)) if c is not None]
    mins = max(1, int(math.ceil((min(left) if left else TTL) / 60.0)))
    return ("The server keeps the last %d downloads for %d minutes; try again in about %d minute%s."
            % (MAX_RETAINED, TTL // 60, mins, "" if mins == 1 else "s"))


def make_room():
    """Drop the oldest finished task, and the files it was holding, until there is room for one more.

    A finished task's file is kept so the row's "Download again from this row" still works, which is the whole reason the list
    has a limit at all - so the oldest finished one is the right thing to give up, never a task that is still running. Returns
    False when every retained task is still queued or running, which is the only case where a person has to wait."""
    while len(TASKS) >= MAX_RETAINED:
        # Round 13314: an unknown age sorts last instead of raising, so the oldest dated task is still the one given up
        # and a task the app cannot date is the last resort rather than a 500. The candidate is chosen as a KEY and a
        # value and removed by its key: the dict is popped by old["id"] below, and a retained dict without an "id" - the
        # shape tests/security_api_test.py builds - raised there instead, after the first two reads were made safe.
        candidates = [(k, v) for k, v in TASKS.items() if finished(v)]
        if not candidates:
            return False
        key, old = min(candidates,
                       key=lambda kv: created_at(kv[1]) if created_at(kv[1]) is not None else float("inf"))
        TASKS.pop(key, None)
        d = old.get("dir")
        if d:
            shutil.rmtree(d, ignore_errors=True)
    return True


@app.post("/tasks")
def create():
    b = request.get_json(silent=True) or {}
    try:
        if not isinstance(b, dict): raise Bad('bad_body', 'A JSON object is required.')
        typ = b.get("type")
        if typ not in ("info", "download"): raise Bad("bad_type", "type must be info or download.")
        if b.get('kind', 'video') not in ('video', 'audio', 'mp3', 'muted'): raise Bad('bad_kind', 'Invalid download kind.')
        it = b.get('item')
        if it is not None and (isinstance(it, bool) or not isinstance(it, int) or it < 0 or it >= MAX_ITEMS):
            raise Bad('bad_item', 'Invalid item number.')
        if b.get('format') is not None and not re.fullmatch(r'[A-Za-z0-9_.+\-]{1,60}', str(b['format'])): raise Bad('bad_format', 'Invalid format.')
        if str(b.get('quality') or '192') not in ('128', '192', '320'): raise Bad('bad_quality', 'Invalid MP3 quality.')
        if b.get('codec') is not None and b['codec'] not in AUDIO_CODECS: raise Bad('bad_codec', 'Invalid audio format.')
        if b.get('subs') is not None: caption_langs(b['subs'], b.get('kind', 'video'))
        if b.get('merge') is not None and b['merge'] not in MERGE_FORMATS: raise Bad('bad_merge', 'Invalid container.')
        if b.get('vformat') is not None and b['vformat'] not in VIDEO_TARGETS: raise Bad('bad_vformat', 'Invalid video format.')
        start, end = sec(b.get('from')), sec(b.get('to'))
        if start is not None and end is not None and end <= start: raise Bad('bad_range', 'Invalid time range.')
        b["url"] = check_url(b.get("url"))
        with LOCK:
            # Round 13990 (downloader): the same request that is still running is answered with the task already doing it, before a
            # slot is taken or the concurrency check can refuse it as "busy". A retry therefore resumes rather than duplicating.
            if typ == "download":
                same = running_same(request_key(b))
                if same:
                    return {"id": same["id"], "reused": True}
            if shutil.disk_usage(WORK).free < 512 * 1024 * 1024: raise Bad('busy', room_sentence())
            if len(TASKS) >= MAX_RETAINED and not make_room(): raise Bad('busy', room_sentence())
            # Round 13953 (queue lane): a fourth download was refused with "Server is busy, try again shortly." while three
            # ran, which is the moment a batch needs the line most. The task is created here and its own thread takes a slot
            # when one frees, so the only refusal left is the retained list, which is a real limit on the host.
            t = {"id": uuid.uuid4().hex, "type": typ, "status": "queued", "progress": 0, "created": time.time()}
            if typ == "download":
                t["key"] = request_key(b)
                t["cancel"] = False
            TASKS[t["id"]] = t
    except Bad as e:
        return jsonify(error={"code": e.code, "message": e.msg}), 400
    try:
        threading.Thread(target=run, args=(t, None, b), daemon=True).start()
    except Exception:
        with LOCK: TASKS.pop(t['id'], None)
        return jsonify(error={'code': 'busy', 'message': 'Could not start the task.'}), 503
    return {"id": t["id"]}


# Round 14017 (downloader): the way out of a download that will not finish. The slot goes back as soon as the download's own hook
# sees the flag, the work directory goes at once, and the id answers "cancelled" for the next fifteen minutes instead of 404 - a
# person who stopped a download should not be told the free server restarted.
@app.delete("/tasks/<tid>")
@app.post("/tasks/<tid>/cancel")
def cancel(tid):
    with LOCK:
        t = TASKS.pop(tid, None)
        if t is None:
            # A second cancel of the same id answers the same thing: the person asked twice and got the same outcome, and a beacon
            # that arrives after the fetch it was a fallback for must not read as an error.
            if tid in CANCELLED: return {"cancelled": True}
            abort(404)
        t["cancel"] = True
        CANCELLED[tid] = time.time()
        d = t.get("dir")
    if d: shutil.rmtree(d, ignore_errors=True)
    return {"cancelled": True}

@app.get("/tasks/<tid>")
def status(tid):
    # Round 14017 (downloader): a cancelled id says cancelled rather than 404, so a poll that arrives after the cancel does not
    # read as "the free server restarted" - the two are different reasons and the card says different things.
    if tid in CANCELLED and tid not in TASKS:
        return {"id": tid, "type": "download", "status": "error",
                "error": {"code": "cancelled", "message": "You cancelled this download."}}
    t = TASKS.get(tid) or abort(404)
    out = {k: t.get(k) for k in ("id", "type", "status", "progress", "phase", "result", "error", "name", "used", "captions", "container", "vformat", "height", "bytes")}
    if t.get("status") == "queued":
        # Round 13953 (queue lane): a queued task says how many are queued ahead of it, so the app can say what the wait is.
        mine = created_at(t)
        out["ahead"] = sum(1 for k, v in TASKS.items()
                           if k != tid and v.get("status") == "queued" and mine is not None
                           and created_at(v) is not None and created_at(v) < mine)
    if t["status"] == "done" and t.get("file"): out["file"] = f"/files/{tid}"
    return out

@app.get("/files/<tid>")
def files(tid):
    t = TASKS.get(tid) or abort(404)
    if t["status"] != "done" or not t.get("file"): abort(404)
    return send_file(os.path.join(t["dir"], t["file"]), as_attachment=True, download_name=t["name"])
