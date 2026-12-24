
const MUSIC_TRACKS = [
    { title: "Sonny Boy Rhapsody", artist: "toe", id: "HSDdRxAEdcs" },
    { title: "Versus the world", artist: "school shooter", id: "j3lg8xUep-w" },
    { title: "I.W.D.", artist: "miraidempa", id: "wVmVXBtbniE" },
    { title: "Ona zna", artist: "Vampiri", id: "_EbtcrJGiPs" },
    { title: "if God doesn't smite you, i will", artist: "Anhero", id: "CuqNvCgE2HE" },
    { title: "gogogogo", artist: "-remix-", id: "4s1z3Ez0kvE" },
     { title: "media naranja", artist: "-remix-", id: "jXDKAEKP0Uw" },
];

let ytPlayer = null;
let ytApiReady = false;
let selectedTrack = 0;
let playerReady = false;
let progressTimer = null;
let isSeeking = false;

function validTracks() {
    return MUSIC_TRACKS.map((track, index) => ({ ...track, originalIndex: index }))
        .filter(track => /^[A-Za-z0-9_-]{11}$/.test(track.id));
}

function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "0:00";
    const s = Math.floor(seconds);
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

function buildMusicPlayer() {
    if (document.getElementById('site-music-player')) return;
    const player = document.createElement('aside');
    player.id = 'site-music-player';
    player.innerHTML = `
      <div class="smp-top" id="smp-drag-handle" title="Drag to move player">
        <span>♫ DOODTLO RADIO <small class="smp-drag-hint">DRAG</small></span>
        <div class="smp-window-buttons">
          <button type="button" id="smp-collapse" aria-label="Minimize player" title="Minimize">−</button>
          <button type="button" id="smp-close" aria-label="Hide player" title="Hide player">×</button>
        </div>
      </div>
      <div class="smp-main">
        <img class="smp-art" src="/gif/music-gif.gif" alt="Music animation">
        <div class="smp-info"><strong id="smp-title">Choose a song</strong><small id="smp-artist">YouTube playlist</small></div>
      </div>
      <div class="smp-progress-row"><span id="smp-current">0:00</span><input id="smp-progress" type="range" min="0" max="1000" value="0" aria-label="Seek"><span id="smp-duration">0:00</span></div>
      <div class="smp-controls">
        <button type="button" id="smp-prev" aria-label="Previous song">|◀</button>
        <button type="button" id="smp-play" class="smp-play" aria-label="Play">▶</button>
        <button type="button" id="smp-next" aria-label="Next song">▶|</button>
        <button type="button" id="smp-list-toggle" aria-label="Show playlist">☷</button>
      </div>
      <div id="smp-playlist" class="smp-playlist" hidden></div>
      <div class="smp-foot" id="smp-status">Select a track to start</div>`;
    document.body.appendChild(player);

    const restore = document.createElement('button');
    restore.type = 'button';
    restore.id = 'smp-restore';
    restore.className = 'smp-restore';
    restore.textContent = '♫';
    restore.setAttribute('aria-label', 'Show music player');
    restore.title = 'Show music player';
    document.body.appendChild(restore);

    const video = document.createElement('div');
    video.id = 'smp-youtube-host';
    video.setAttribute('aria-hidden', 'true');
    document.body.appendChild(video);

    document.getElementById('smp-collapse').addEventListener('click', () => {
        player.classList.toggle('smp-minimized');
        localStorage.setItem('smp-minimized', player.classList.contains('smp-minimized') ? '1' : '0');
    });
    document.getElementById('smp-close').addEventListener('click', () => {
        player.classList.add('smp-hidden');
        restore.classList.add('visible');
        localStorage.setItem('smp-hidden', '1');
    });
    restore.addEventListener('click', () => {
        player.classList.remove('smp-hidden');
        restore.classList.remove('visible');
        localStorage.setItem('smp-hidden', '0');
    });
    document.getElementById('smp-play').addEventListener('click', toggleMusic);
    document.getElementById('smp-prev').addEventListener('click', () => changeTrack(-1));
    document.getElementById('smp-next').addEventListener('click', () => changeTrack(1));
    document.getElementById('smp-list-toggle').addEventListener('click', () => {
        const list = document.getElementById('smp-playlist');
        list.hidden = !list.hidden;
    });
    document.getElementById('smp-progress').addEventListener('input', event => {
        isSeeking = true;
        const duration = ytPlayer && ytPlayer.getDuration ? ytPlayer.getDuration() : 0;
        document.getElementById('smp-current').textContent = formatTime(duration * Number(event.target.value) / 1000);
    });
    document.getElementById('smp-progress').addEventListener('change', event => {
        const duration = ytPlayer && ytPlayer.getDuration ? ytPlayer.getDuration() : 0;
        if (duration && ytPlayer.seekTo) ytPlayer.seekTo(duration * Number(event.target.value) / 1000, true);
        isSeeking = false;
    });
    // Restore saved window state and enable mouse + touch dragging.
    if (localStorage.getItem('smp-minimized') === '1') player.classList.add('smp-minimized');
    if (localStorage.getItem('smp-hidden') === '1') {
        player.classList.add('smp-hidden');
        restore.classList.add('visible');
    }
    restoreMusicPlayerPosition(player);
    enableMusicPlayerDragging(player);
    renderPlaylist();
}

function restoreMusicPlayerPosition(player) {
    try {
        const saved = JSON.parse(localStorage.getItem('smp-position') || 'null');
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
            player.style.left = saved.x + 'px';
            player.style.top = saved.y + 'px';
            player.style.right = 'auto';
            player.style.bottom = 'auto';
        }
    } catch (_) {}
    clampMusicPlayerPosition(player);
    window.addEventListener('resize', () => clampMusicPlayerPosition(player));
}

function clampMusicPlayerPosition(player) {
    if (!player || player.classList.contains('smp-hidden')) return;
    const rect = player.getBoundingClientRect();
    const margin = 8;
    const x = Math.max(margin, Math.min(rect.left, window.innerWidth - rect.width - margin));
    const y = Math.max(margin, Math.min(rect.top, window.innerHeight - rect.height - margin));
    player.style.left = x + 'px';
    player.style.top = y + 'px';
    player.style.right = 'auto';
    player.style.bottom = 'auto';
}

function enableMusicPlayerDragging(player) {
    const handle = document.getElementById('smp-drag-handle');
    if (!handle) return;
    let startX = 0, startY = 0, originX = 0, originY = 0, moved = false;
    handle.addEventListener('pointerdown', event => {
        if (event.target.closest('button')) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        const rect = player.getBoundingClientRect();
        startX = event.clientX; startY = event.clientY;
        originX = rect.left; originY = rect.top; moved = false;
        handle.setPointerCapture(event.pointerId);
        player.classList.add('smp-dragging');
        event.preventDefault();
    });
    handle.addEventListener('pointermove', event => {
        if (!handle.hasPointerCapture(event.pointerId)) return;
        const dx = event.clientX - startX, dy = event.clientY - startY;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        const x = Math.max(8, Math.min(originX + dx, window.innerWidth - player.offsetWidth - 8));
        const y = Math.max(8, Math.min(originY + dy, window.innerHeight - player.offsetHeight - 8));
        player.style.left = x + 'px'; player.style.top = y + 'px';
        player.style.right = 'auto'; player.style.bottom = 'auto';
    });
    const finish = event => {
        if (!handle.hasPointerCapture(event.pointerId)) return;
        handle.releasePointerCapture(event.pointerId);
        player.classList.remove('smp-dragging');
        if (moved) localStorage.setItem('smp-position', JSON.stringify({
            x: parseFloat(player.style.left) || 8, y: parseFloat(player.style.top) || 8
        }));
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
}

function renderPlaylist() {
    const list = document.getElementById('smp-playlist');
    if (!list) return;
    const tracks = validTracks();
    list.innerHTML = '';
    if (!tracks.length) {
        list.textContent = 'Add YouTube video IDs in shared.js';
        return;
    }
    tracks.forEach((track, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'smp-track' + (track.originalIndex === selectedTrack ? ' active' : '');
        button.innerHTML = `<span>${String(index + 1).padStart(2, '0')}</span><span class="smp-track-name"></span><span>▶</span>`;
        button.querySelector('.smp-track-name').textContent = track.title + ' — ' + track.artist;
        button.addEventListener('click', () => playTrack(track.originalIndex));
        list.appendChild(button);
    });
}

function loadYouTubeAPI() {
    if (window.YT && window.YT.Player) { ytApiReady = true; createYouTubePlayer(); return; }
    if (document.getElementById('youtube-iframe-api')) return;
    const tag = document.createElement('script');
    tag.id = 'youtube-iframe-api';
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
    window.onYouTubeIframeAPIReady = function () { ytApiReady = true; createYouTubePlayer(); };
}

function createYouTubePlayer() {
    if (!ytApiReady || ytPlayer) return;
    ytPlayer = new YT.Player('smp-youtube-host', {
        height: '200', width: '200', videoId: validTracks()[0]?.id || '',
        playerVars: { playsinline: 1, controls: 0, rel: 0 },
        events: {
            onReady: () => { playerReady = true; updatePlayerText(); },
            onStateChange: event => {
                const playing = event.data === YT.PlayerState.PLAYING;
                document.getElementById('smp-play').textContent = playing ? 'Ⅱ' : '▶';
                document.getElementById('smp-status').textContent = playing ? 'Now playing' : (event.data === YT.PlayerState.ENDED ? 'Track ended' : 'Paused');
                if (playing) startProgress();
                else stopProgress();
            },
            onError: () => { document.getElementById('smp-status').textContent = 'YouTube could not play this video'; }
        }
    });
}

function updatePlayerText() {
    const track = MUSIC_TRACKS[selectedTrack];
    document.getElementById('smp-title').textContent = track.title;
    document.getElementById('smp-artist').textContent = track.artist;
    renderPlaylist();
}

function playTrack(index) {
    const track = MUSIC_TRACKS[index];
    if (!track || !/^[A-Za-z0-9_-]{11}$/.test(track.id)) {
        document.getElementById('smp-status').textContent = 'Add a valid YouTube video ID for this track in shared.js';
        return;
    }
    selectedTrack = index;
    updatePlayerText();
    loadYouTubeAPI();
    const waitForPlayer = () => {
        if (playerReady && ytPlayer) ytPlayer.loadVideoById(track.id);
        else window.setTimeout(waitForPlayer, 150);
    };
    waitForPlayer();
}

function toggleMusic() {
    loadYouTubeAPI();
    const waitForPlayer = () => {
        if (!playerReady || !ytPlayer) { window.setTimeout(waitForPlayer, 150); return; }
        const state = ytPlayer.getPlayerState();
        if (state === YT.PlayerState.PLAYING) ytPlayer.pauseVideo();
        else if (state === YT.PlayerState.PAUSED) ytPlayer.playVideo();
        else playTrack(selectedTrack);
    };
    waitForPlayer();
}

function changeTrack(direction) {
    const tracks = validTracks();
    if (!tracks.length) return;
    const current = tracks.findIndex(track => track.originalIndex === selectedTrack);
    const next = (current + direction + tracks.length) % tracks.length;
    playTrack(tracks[next].originalIndex);
}

function startProgress() {
    stopProgress();
    progressTimer = window.setInterval(() => {
        if (!ytPlayer || !ytPlayer.getDuration || isSeeking) return;
        const duration = ytPlayer.getDuration() || 0;
        const current = ytPlayer.getCurrentTime() || 0;
        document.getElementById('smp-current').textContent = formatTime(current);
        document.getElementById('smp-duration').textContent = formatTime(duration);
        document.getElementById('smp-progress').value = duration ? current / duration * 1000 : 0;
    }, 500);
}
function stopProgress() { if (progressTimer) window.clearInterval(progressTimer); progressTimer = null; }

// -------------------- SHARED DECORATIONS --------------------
// Add or remove floating gifs here. Nothing needed in the HTML files.
const DECORATION_GIFS = [
    "/gif/float1.gif", "/gif/floats2.gif", "/gif/float3.gif", "https://i.gifer.com/origin/b0/b095a8bb3eacb77e5a324783d98ae960_w200.webp",
    "/gif/floats4.gif","https://i.gifer.com/origin/04/04dfefa22f19c25db36fc502872405b3_w200.webp", "/gif/float5.gif", "/gif/float6.gif",
    "/gif/float7.gif", "/gif/float8.gif", "/gif/float9.gif","https://giffiles.alphacoders.com/115/115996.gif",
    "/gif/float10.gif","https://i.gifer.com/origin/f2/f24237ef732045142db85f228e267ed4_w200.webp","https://i.gifer.com/origin/eb/ebdb532bdae36daef49853e4ea5c6fc9_w200.webp", "https://i.gifer.com/origin/ea/ea2e68fa7dbbff816e3518c30c5fb560_w200.webp","https://i.gifer.com/origin/ac/ac2fcfd88eb1a1ea9030d190b561ac9e_w200.webp","https://nimravidae.neocities.org/images/tgifs/big/windows.gif" , "/gif/thonk.gif", "/gif/float12.gif", "https://i.gifer.com/origin/17/176484485f3345a6351f03634a3a05fd_w200.webp",
    "/gif/float13.gif", "/gif/float14.gif", "/img/float15.jpg,"
];

function buildDecorations() {
    if (document.querySelector('.bg-decoration')) return;
    DECORATION_GIFS.forEach(src => {
        const img = document.createElement('img');
        img.src = src;
        img.className = 'bg-decoration';
        img.alt = '';
        document.body.appendChild(img);
    });
}

function placeDecorations() {
    const gifs = document.querySelectorAll('.bg-decoration');
    const container = document.querySelector('.container');
    if (!gifs.length || !container) return;
    const rect = container.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const viewportWidth = document.documentElement.clientWidth;
    const pageHeight = document.documentElement.scrollHeight;
    const spacing = pageHeight / gifs.length;
    gifs.forEach((gif, i) => {
        gif.style.position = 'absolute'; gif.style.bottom = 'auto'; gif.style.right = 'auto';
        gif.style.top = (scrollTop + i * spacing + 40) + 'px';
        const useLeft = i % 2 === 0;
        const availableMargin = useLeft ? rect.left : viewportWidth - rect.right;
        const idealSize = 45 + Math.random() * 30;
        const size = Math.max(18, Math.min(idealSize, availableMargin - 8));
        gif.style.width = size + 'px'; gif.style.height = 'auto';
        if (availableMargin > size + 6) {
            const offset = Math.random() * (availableMargin - size - 6) + 3;
            gif.style.left = useLeft ? offset + 'px' : (rect.right + offset) + 'px'; gif.style.display = '';
        } else gif.style.display = 'none';
    });
}

// -------------------- PAGE NAVIGATION WITHOUT RELOADING --------------------
// Only .container is replaced. The music player and YouTube iframe stay in <body>.

let navigationRequestId = 0;

async function navigateSite(url, push = true) {
    const target = new URL(url, window.location.href);

    if (target.origin !== window.location.origin) {
        window.location.href = target.href;
        return;
    }

    const requestId = ++navigationRequestId;

    try {
        const response = await fetch(target.href, {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-cache',
            headers: { 'X-Requested-With': 'fetch' }
        });

        if (!response.ok) {
            throw new Error(`Page request failed: ${response.status}`);
        }

        const html = await response.text();
        const nextDoc = new DOMParser().parseFromString(html, 'text/html');
        const nextContainer = nextDoc.querySelector('.container');
        const currentContainer = document.querySelector('.container');

        if (!currentContainer || !nextContainer) {
            throw new Error('The requested page does not contain .container');
        }

        // Ignore an older request if another navigation was started meanwhile.
        if (requestId !== navigationRequestId) return;

        // Swap page content only. The music player and YouTube iframe are untouched.
        currentContainer.innerHTML = nextContainer.innerHTML;
        document.title = nextDoc.title || document.title;

        document.querySelectorAll('.site-nav a[href]').forEach(link => {
            const linkUrl = new URL(link.getAttribute('href'), window.location.href);
            link.classList.toggle('active', linkUrl.pathname === target.pathname);
        });

        if (push) {
            history.pushState({ page: target.pathname }, '', target.pathname + target.search + target.hash);
        }

        // Newly inserted blog containers need their previews rendered again.
        renderBlogLists();
        renderGallery();

        window.scrollTo(0, 0);
        requestAnimationFrame(placeDecorations);

    } catch (error) {
        // Do not force a full-page reload here: that would destroy the YouTube player.
        console.error('AJAX navigation failed; music player was preserved:', error);
    }
}

// Delegated handler also catches links inserted later by the blog renderer.
document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented) return;

    if (event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey) return;
    if (link.target && link.target.toLowerCase() !== '_self') return;
    if (link.hasAttribute('download')) return;

    const target = new URL(link.href, window.location.href);

    // Let external links and non-HTML resources behave normally.
    if (target.origin !== window.location.origin) return;
    if (!/\.html?$/i.test(target.pathname)) return;

    // Preserve native same-page hash navigation.
    if (target.pathname === window.location.pathname &&
        target.search === window.location.search && target.hash) return;

    event.preventDefault();
    navigateSite(target.href, true);
});

// Browser back/forward also swaps only the .container.
window.addEventListener('popstate', () => {
    navigateSite(window.location.href, false);
});

// -------------------- BACKGROUND SLIDESHOW --------------------
const backgrounds = ["/img/bgm.jpg", "/img/bgm2.jpg", "/img/bgm3.jpg"];
const bgSwitchSeconds = 8;
let bgIndex = 0;
let showingA = true;
const bgA = document.getElementById('bg-a');
const bgB = document.getElementById('bg-b');
if (bgA && bgB) {
    bgA.style.backgroundImage = `url('${backgrounds[0]}')`;
    bgA.style.opacity = 1;
    window.setInterval(() => {
        bgIndex = (bgIndex + 1) % backgrounds.length;
        const nextLayer = showingA ? bgB : bgA;
        const prevLayer = showingA ? bgA : bgB;
        nextLayer.style.backgroundImage = `url('${backgrounds[bgIndex]}')`;
        nextLayer.style.opacity = 1; prevLayer.style.opacity = 0; showingA = !showingA;
    }, bgSwitchSeconds * 1000);
}

buildMusicPlayer();
buildDecorations();
window.addEventListener('load', () => requestAnimationFrame(placeDecorations));
window.addEventListener('resize', placeDecorations);


// -------------------- BLOG POSTS --------------------
// Add each new article here. Newest posts should be listed first.
const BLOG_POSTS = [
    { title: "akvarium", date: "December 5, 2026", file: "/html/posts/2026-12-5-blog3.html", preview: "im tired of practicals.... whtas even the point anymore.Anyways i think i will add a site image this week.also i hav to make a ranking of all kino album aswell. Its a pending work.", image: "https://i.pinimg.com/736x/80/64/78/8064781f287edc67c89d6ff19d96843f.jpg", sideImage: "https://i.pinimg.com/736x/4c/30/5e/4c305eb62d14c54ff27ef7bc9908f653.jpg" }
    ,
    { title: "i am ponytail moe", date: "November, 2026", file: "/html/posts/2025-11-15-blog2.html", preview: "I had like a hundred assignments due . Did complete like 55% of them rest of all are jus left undone . Even now I'm doing practical files just one day before exam.", image: "https://i.pinimg.com/736x/09/46/b1/0946b12f3dc80f8e8e227e9bde0aab68.jpg" },
    { title: "ya", date: "November, 2025", file: "/html/posts/2025-11-22-blog1.html", preview: "well i havent much thought why , i started this in nov last year just for fun, i did know about neociteis since 2024 tho- from a yt video. I dont much have anything to say like that , im just gonna post a poetry i did during that same time-", image: "/img/post1.jpg", sideImage: "/img/inline1.jpg" }
    
];

function escapeBlogHTML(value) {
    return String(value ?? "").replace(/[&<>\"]/g, char => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;"}[char]));
}
function blogCard(post, full = false) {
    const image = post.image ? `<img src="${escapeBlogHTML(post.image)}" class="post-banner-img" alt="" onerror="this.style.display='none';">` : "";
    const side = post.sideImage ? `<img src="${escapeBlogHTML(post.sideImage)}" class="post-inline-img" alt="" onerror="this.style.display='none';">` : "";
    return `<article class="blog-post">${image}<div class="post-date"> ${escapeBlogHTML(post.date)}</div><h3>${escapeBlogHTML(post.title)}</h3>${side}<p class="post-preview">${escapeBlogHTML(post.preview)}</p><a class="action-button" href="${escapeBlogHTML(post.file)}">Read more →</a></article>`;
}
function renderBlogLists() {
    const list = document.getElementById("blog-post-list");
    if (list) list.innerHTML = BLOG_POSTS.length ? BLOG_POSTS.map(post => blogCard(post)).join("") : "<p>No posts yet.</p>";
    const latest = document.getElementById("home-latest-posts");
    if (latest) latest.innerHTML = BLOG_POSTS.length ? BLOG_POSTS.slice(0, 2).map(post => `<div class="post-teaser"><div class="post-date"> ${escapeBlogHTML(post.date)}</div><h3>${escapeBlogHTML(post.title)}</h3><p>${escapeBlogHTML(post.preview)}</p><a href="${escapeBlogHTML(post.file)}">Read more →</a></div>`).join("") : "<p>No posts yet.</p>";
}
renderBlogLists();


// -------------------- GALLERY ALBUMS --------------------
// Add each new artwork file name to the right album. Order here = order in the popup.
const GALLERY_REPO = 'kamisama395/doodtlo-neocites';
const GALLERY_BRANCH = 'main';
const GALLERY_FOLDER = 'art/';
const GALLERY_ALBUMS = [
    { title: 'Pre 2025', files: [
        '20241.jpg', '20242.jpg', '20243.jpg', '20244.jpg', '20245.jpg',
        '20246.jpg', '20247.jpg', '20248.jpg', '20249.jpg'
    ] },
    { title: '2025', files: [
        '20250.jpg', '20251.jpg', '20252.jpg', '20253.jpg', '20254.jpg',
        '20255.jpg', '20256.jpg', '20257.jpg', '20258.jpg', '20259.jpg',
        '202511.jpg', '202512.jpg'
    ] },
    { title: 'Post 2025', files: [
        '20260.jpg', '20261.jpg', '20262.jpg', '20263.jpg', '20264.jpg',
        '20265.jpg', '20266.jpg'
    ] }
];

function galleryUrl(name) {
    return `https://raw.githubusercontent.com/${GALLERY_REPO}/${GALLERY_BRANCH}/${GALLERY_FOLDER}${encodeURIComponent(name)}`;
}

function openAlbum(title, files) {
    const modal = document.getElementById('album-modal');
    const grid = document.getElementById('album-modal-grid');
    if (!modal || !grid) return;
    document.getElementById('album-modal-title').textContent = title;
    grid.innerHTML = '';
    files.forEach(name => {
        const img = document.createElement('img');
        img.src = galleryUrl(name);
        img.loading = 'lazy';
        img.alt = name;
        grid.appendChild(img);
    });
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    grid.scrollTop = 0;
}

function closeAlbum() {
    const modal = document.getElementById('album-modal');
    if (modal) modal.hidden = true;
    document.body.style.overflow = '';
}

document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeAlbum();
});

// Runs on first load and after every page swap, same as renderBlogLists().
function renderGallery() {
    document.body.style.overflow = '';
    const box = document.getElementById('albums');
    if (!box) return;

    box.innerHTML = '';
    GALLERY_ALBUMS.forEach(album => {
        if (!album.files.length) return;
        const frame = document.createElement('div');
        frame.className = 'gallery-frame album-frame';
        frame.innerHTML = `
            <div class="gallery-img-space"><img src="${galleryUrl(album.files[0])}" alt="${album.title}"></div>
            <div class="gallery-caption">${album.title}</div>
            <div class="gallery-date">${album.files.length} artworks</div>`;
        frame.onclick = () => openAlbum(album.title, album.files);
        box.appendChild(frame);
    });

    const modal = document.getElementById('album-modal');
    const closeButton = document.getElementById('album-modal-close');
    if (closeButton) closeButton.onclick = closeAlbum;
    if (modal) modal.onclick = event => { if (event.target === modal) closeAlbum(); };
}
renderGallery();


