/**
 * Checks the page inside the running program, on a real Windows. It talks to the browser through its
 * debugging port, which run.ps1 opens only for this test.
 *
 * Usage: node tests/windows/page-check.mjs <port> <least number of icons>
 * Prints one line per check, as "ok|name|detail" or "FAIL|name|detail".
 */
const [port, leastIcons] = process.argv.slice(2).map(Number);
const WAIT_MS = 30000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function report(isOk, name, detail) {
  console.log(`${isOk ? 'ok' : 'FAIL'}|${name}|${detail}`);
}

/** Opens the page of the program and returns a function that runs code in it. */
async function connect() {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const target = targets.find(({ type, url }) => type === 'page' && url.includes('index.html'));
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  const waiting = new Map();
  let lastId = 0;
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    waiting.get(id)?.(error ? { error } : result);
    waiting.delete(id);
  };
  const call = (method, params) =>
    new Promise(resolve => {
      waiting.set(++lastId, resolve);
      socket.send(JSON.stringify({ id: lastId, method, params }));
    });
  const run = async code => {
    const answer = await call('Runtime.evaluate', {
      expression: `(async () => {
        const { state } = await import(new URL('js/core/state.js', location.href));
        ${code}
      })()`,
      awaitPromise: true,
      returnByValue: true
    });
    if (answer.error || answer.exceptionDetails) {
      throw new Error(answer.error?.message ?? answer.exceptionDetails.exception?.description);
    }
    return answer.result.value;
  };
  return { call, run, close: () => socket.close() };
}

/** Repeats a question to the page until the answer is good, or the time runs out. */
async function waitFor(question, isGood) {
  const end = Date.now() + WAIT_MS;
  let answer = await question();
  while (!isGood(answer) && Date.now() < end) {
    await sleep(500);
    answer = await question();
  }
  return answer;
}

const { call, run, close } = await connect();

const iconCount = () => run('return state.items.filter(item => item.file).length;');
const awakeCount = () =>
  run('return state.items.filter(item => !item.body.isSleeping && !item.body.isStatic).length;');
const wherePath = name =>
  run(`const item = state.items.find(other => other.file?.endsWith(${JSON.stringify(name)}));
    return item && { x: item.body.position.x, y: item.body.position.y, scale: state.viewScale };`);

const checks = {
  async 'The page reads the desktop files'() {
    const count = await waitFor(iconCount, number => number >= leastIcons);
    return [count >= leastIcons, `${count} icons with a file`];
  },

  async 'Everything comes to rest'() {
    const awake = await waitFor(awakeCount, number => number === 0);
    return [awake === 0, `${awake} still moving`];
  },

  async 'At rest it draws nothing'() {
    await sleep(3000);
    const frames = await run(`const before = state.frameCount;
      let frames = 0;
      let last = before;
      for (let i = 0; i < 30; i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        frames += Math.max(0, state.frameCount - last);
        last = state.frameCount;
      }
      return frames;`);
    return [frames === 0, `${frames} frames in 3 seconds`];
  },

  async 'An icon can be dragged'() {
    const from = await wherePath('Drag me.txt');
    const mouse = (type, x, y) =>
      call('Input.dispatchMouseEvent', {
        type,
        x: x * from.scale,
        y: y * from.scale,
        button: 'left',
        buttons: type === 'mouseReleased' ? 0 : 1,
        clickCount: 1
      });
    await mouse('mousePressed', from.x, from.y);
    for (let step = 1; step <= 10; step++) {
      await mouse('mouseMoved', from.x + step * 20, from.y - step * 20);
      await sleep(30);
    }
    await sleep(300);
    const held = await wherePath('Drag me.txt');
    await mouse('mouseReleased', from.x + 200, from.y - 200);
    return [held.y < from.y - 60, `it went up ${Math.round(from.y - held.y)} pixels`];
  }
};

for (const [name, check] of Object.entries(checks)) {
  try {
    const [isOk, detail] = await check();
    report(isOk, name, detail);
  } catch (error) {
    report(false, name, String(error.message).split('\n')[0]);
  }
}

// What tar.exe of this Windows accepts is information about Windows: run.ps1 looks at the folders
await run(`const { startUnzip } = await import(new URL('js/files/unzip.js', location.href));
  for (const item of state.items.filter(other => /\\.(7z|zip)$/.test(other.file ?? ''))) {
    startUnzip(item);
  }`);
close();
