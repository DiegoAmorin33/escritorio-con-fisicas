# Performance

How much the program uses, how that is measured and why it should be little.

## Results on Windows

**Pending: run [`tools/measure.ps1`](../tools/measure.ps1).** Nothing has been measured with this method yet.

| Situation                     | CPU, average | CPU, peak | Memory, average | Memory, peak | GPU, average |
| ----------------------------- | -----------: | --------: | --------------: | -----------: | -----------: |
| Icons still, nothing on top   |      pending |   pending |         pending |      pending |      pending |
| Icons moving (thrown nonstop) |      pending |   pending |         pending |      pending |      pending |
| A window on top               |      pending |   pending |         pending |      pending |      pending |
| Full-screen game on top       |      pending |   pending |         pending |      pending |      pending |

The figures belong to one computer: always publish them with the machine details that the script writes below the table.

## Frames requested by the page

This part doesn't need Windows. [`tests/bench/page-bench.mjs`](../tests/bench/page-bench.mjs) opens the page in Chromium with 50 icons, plays the part of the Windows program and counts the animation frames that the page asks for:

| Situation                                           |      Frames per second |
| --------------------------------------------------- | ---------------------: |
| Icons still                                         |                      0 |
| Icons moving                                        | 60 (the default limit) |
| A window over part of the desktop, icons in mid-air |                      0 |
| Desktop fully covered, icons in mid-air             |                      0 |

The zeros are exact and don't depend on the computer: in those situations the page requests no frame and draws nothing. The 60 is an upper limit, and a slow computer may not reach it.

On a CI-like Linux VM, with all 50 icons in motion, one physics step took about 0.2 ms and issuing the drawing commands of one frame about 0.3 ms. At 60 frames per second there are two steps per frame. This is JavaScript time only. It leaves out turning those commands into pixels, and it isn't a figure for the program on Windows.

## Why it should use little

- **Nothing moves, nothing is drawn.** The physics engine puts icons at rest to sleep. After each frame, [`loop.js`](../app/web/js/physics/loop.js) asks for another one only if something is still moving. Otherwise the loop ends until something changes.
- **Covered means paused.** [`CoverageMonitor.cs`](../app/Desktop/CoverageMonitor.cs) checks which windows are over the desktop. By default, any normal window on top pauses the physics and the animations, even in mid-throw. The **Pause** setting can limit this to a fully covered desktop or turn it off.
- **Memory is given back.** After 30 seconds fully covered, the program asks WebView2 to lower its memory use.

At rest the program isn't at zero. A few timers keep running: every 2 seconds it checks for windows on top, every 10 seconds it updates its own usage meter, and once a second the page runs a small check. Expect close to 0 %, not exactly 0 %.

Some things do keep the page drawing while visible, such as moving water or a prize animation.

## How to reproduce

### On Windows

Open the program, put 50 icons on the desktop and, from the project folder, run:

```
powershell -ExecutionPolicy Bypass -File tools\measure.ps1
```

It needs no administrator, installs nothing and uses no network. It guides you through the four situations, measures each for 60 seconds (`-Seconds` changes it) and saves the table in `docs/performance-results.md`.

For figures that can be compared, plug in the laptop, leave the usage overlay off and keep the default pause and frame limit settings.

### The page alone

```
npm install --global playwright
npx playwright install chromium
node tests/bench/page-bench.mjs
```

`--icons` and `--seconds` change the number of icons and the length of each sample. It ends with an error if a frame is requested while still or covered.

## What each figure means

- **Processes.** `EscritorioFisico.exe` plus its own `msedgewebview2.exe` processes, added up. Programs that you open from the desktop don't count.
- **CPU.** Processor time used, divided by elapsed time and by the number of logical processors: 100 % is the whole machine. The average covers the whole sample. The peak is the highest 2-second interval.
- **Memory.** Private bytes: memory that belongs only to these processes, whether or not it is in RAM at that moment. It is what the program's own meter shows ([`ProcessUsage.cs`](../app/Usage/ProcessUsage.cs)). Task Manager shows the private working set instead, which is usually lower.
- **GPU.** Share of time that the busiest engine of the graphics card worked for these processes. `n/a` means that Windows didn't offer the counter. It doesn't include the work Windows does to put all windows together on the screen.

CPU and memory use the same definitions as the program's own meter, so the two should agree. Small differences are normal, because each one samples at its own moments.
