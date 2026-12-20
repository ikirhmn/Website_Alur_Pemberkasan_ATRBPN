/* Handler klik notifikasi di perangkat/HP agar langsung membuka berkas terkait */
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var targetPath =
    (event.notification.data && event.notification.data.targetPath) ||
    '/tugas-saya';
  var normalizedPath = targetPath.startsWith('/')
    ? targetPath
    : '/' + targetPath;
  var targetUrl = new URL('/#' + normalizedPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (clientList) {
        for (var i = 0; i < clientList.length; i++) {
          var client = clientList[i];
          if ('focus' in client) {
            client.focus();
            if ('postMessage' in client) {
              client.postMessage({
                type: 'BPN_NOTIFICATION_CLICK',
                targetPath: normalizedPath,
              });
            }
            if ('navigate' in client) {
              try {
                return client.navigate(targetUrl);
              } catch (e) {
                return client;
              }
            }
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
