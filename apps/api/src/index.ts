import http from 'node:http';

let counter: number = 0;

function getState() {
  return { counter, timestamp: new Date().toISOString(), pid: process.pid };
}

setInterval((): void => {
  counter += 1;
}, 1000);

const server = http.createServer((req, res) => {
  if (req.url === '/break') {
    const snapshot = getState();
    debugger;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Paused on debugger; resume to continue', snapshot }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: true, state: getState() }));
});

server.listen(3000, () => {
  console.log(`API listening on http://localhost:3000 (PID ${process.pid})`);
  console.log('Attach debugger on 127.0.0.1:9229 if started with --inspect or --inspect-brk');
  console.log('Hit /break to trigger a breakpoint.');
});
