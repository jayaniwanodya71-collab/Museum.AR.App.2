/* Museum AR — offline cache v3 (best effort).
   Caches the app page, gallery photos and videos so the installed
   home-screen app keeps working without a connection once it has
   been opened online at least once. Video range requests are
   answered from the cache with proper 206 responses so playback
   and seeking keep working offline. */
var CACHE = 'museum-ar-v3';
var CORE = [
  '../index.html',
  './manifest.webmanifest',
  './app-icon-192.png',
  './app-icon-512.png',
  './app-screenshot.jpg',
  './exhibit-stoneage.webp',
  './exhibit-anuradhapura.webp',
  './exhibit-polonnaruwa.webp',
  './exhibit-transitional.webp',
  './exhibit-kandy.webp',
  './exhibit-stone.webp',
  './exhibit-tholuwila.webp',
  './exhibit-arts.webp',
  './exhibit-coins.webp',
  './exhibit-artefacts.webp',
  './exhibit-photos.webp',
  './exhibit-structures.webp'
];
var VIDEOS = [
  './exhibit-stoneage.mp4',
  './exhibit-anuradhapura.mp4',
  './exhibit-polonnaruwa.mp4',
  './exhibit-transitional.mp4',
  './exhibit-kandy.mp4',
  './exhibit-stone.mp4',
  './exhibit-tholuwila.mp4',
  './exhibit-arts.mp4',
  './exhibit-coins.mp4',
  './exhibit-arms.mp4',
  './exhibit-banners.mp4',
  './exhibit-artefacts.mp4',
  './exhibit-photos.mp4',
  './exhibit-structures.mp4'
];
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(CORE).then(function () {
        return Promise.all(VIDEOS.map(function (u) { return c.add(u).catch(function () {}); }));
      });
    }).then(function () { return self.skipWaiting(); }).catch(function () {})
  );
});
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }).catch(function () {})
  );
});
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
function rangeResponse(full, rangeHeader) {
  return full.arrayBuffer().then(function (buf) {
    var total = buf.byteLength;
    var m = /bytes=(\d*)-(\d*)/.exec(rangeHeader || '');
    var start = m && m[1] ? parseInt(m[1], 10) : 0;
    var end = m && m[2] ? parseInt(m[2], 10) : total - 1;
    if (start >= total) {
      return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
    }
    end = Math.min(end, total - 1);
    var slice = buf.slice(start, end + 1);
    var headers = new Headers(full.headers);
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + total);
    headers.set('Content-Length', String(slice.byteLength));
    headers.set('Accept-Ranges', 'bytes');
    return new Response(slice, { status: 206, statusText: 'Partial Content', headers: headers });
  });
}
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var range = e.request.headers.get('range');
  var isNav = e.request.mode === 'navigate';
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      if (hit) {
        if (range) return rangeResponse(hit.clone(), range);
        if (isNav) {
          /* Refresh the cached page in the background for next launch. */
          fetch(e.request).then(function (res) {
            if (res && res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put('../index.html', cp); }).catch(function () {}); }
          }).catch(function () {});
        }
        return hit;
      }
      return fetch(e.request).then(function (res) {
        if (range) {
          /* Let the network answer range requests directly (proper 206);
             cache the full file in the background for offline use. */
          if (res && res.ok && new URL(e.request.url).origin === self.location.origin) {
            fetch(e.request.url).then(function (fullRes) {
              if (fullRes && fullRes.ok) caches.open(CACHE).then(function (c) { c.put(e.request.url, fullRes); }).catch(function () {});
            }).catch(function () {});
          }
          return res;
        }
        if (res && res.ok && new URL(e.request.url).origin === self.location.origin) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        if (isNav) return caches.match('../index.html');
        return hit;
      });
    })
  );
});
