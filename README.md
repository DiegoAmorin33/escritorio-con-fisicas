# Physics Desktop

[Español](README.es.md)

Turns the Windows desktop into a place where icons fall, get thrown and pile up.

**[Try it in your browser](https://diegoamorin33.github.io/escritorio-con-fisicas/)** · [Download for Windows](../../releases/latest)

![Icons being thrown across the desktop](screenshots/throwing-icons.gif)

*Recorded from the browser demo. On your PC you see your own icons and wallpaper.*

## What it does

- Icons have weight: grab them, throw them, watch them bounce and stay where they land.
- Folders are boxes, and they can also be tier lists or gacha machines with odds.
- Draw shelves, shapes and water, hang things and choose how deep each one sits.
- It draws nothing while a window or a game is on top, or when everything is still ([how it's measured](docs/PERFORMANCE.md)).
- It saves one backup a day of how everything is arranged.
- Share the look of your desktop as a file, without your icons or names: see [themes](themes/README.md).
- Available in English, Spanish, Portuguese, French, German and Italian.
- Your files aren't moved or deleted unless you turn on "Move files" or use the Windows options.

![The desktop with shelves, a tier list and a bin](screenshots/desktop.png)

![A gacha prize and the fonts to choose from](screenshots/gacha.png)

## Download

1. Go to [Releases](../../releases/latest) and get `EscritorioFisico-….zip`.
2. Right-click the ZIP > **Extract All**.
3. Open `EscritorioFisico.exe`. There is no installer.

![Opening EscritorioFisico.exe from the extracted folder](screenshots/opening.gif)

Windows may warn about an "unknown publisher" because the program isn't signed. To continue: **More info > Run anyway**.

It needs 64-bit Windows 11 with WebView2, which normally comes preinstalled. It hasn't been tested on Windows 10.

## Updates

Once a day it asks GitHub whether there's a new version and gets it ready for the next time you open it. It doesn't send any of your data. Turn it off from the icon next to the clock > **Update automatically**.

## Back to the normal desktop

Right-click the icon next to the clock > **Show my normal desktop** or **Exit**.

## How it works

The program has two halves that talk through JSON messages:

- A **C#** program puts a window behind your real icons and does everything that needs Windows: reading files and icons, moving them, backups and updates.
- A **web page** inside that window, written in plain JavaScript, simulates the physics and draws it all on a canvas.

```mermaid
flowchart LR
    subgraph windows["C# program (app/)"]
        files["Files and icons<br/>Files/, Explorer/"]
        host["Desktop window<br/>Desktop/, Page/"]
        services["Backups and updates<br/>Backups/, Updates/"]
        files --> host
        services --> host
    end

    subgraph page["Web page (app/web/js/)"]
        messages["Messages<br/>core/messages.js"]
        state["Shared state<br/>core/state.js"]
        physics["Physics, 120 steps per second<br/>physics/ + Matter.js"]
        drawing["Drawing on a canvas<br/>drawing/"]
        input["Mouse, keyboard, menus<br/>input/, menus/"]
        messages --> state
        input --> state
        state --> physics
        physics --> drawing
    end

    host <-->|"WebView2, JSON messages"| messages
    demo["Simulated Windows<br/>for the browser demo<br/>js/demo/"] <-.->|"same messages"| messages
```

What happens when you throw an icon:

1. `input/drag.js` ties the icon to the mouse with an invisible spring.
2. `physics/loop.js` advances the simulation in fixed steps of 1/120 of a second, however fast the screen is.
3. On release the icon keeps its speed. Matter.js works out the collisions using the icon's own outline, which `physics/hitbox.js` traces from its transparent pixels.
4. `drawing/scene.js` paints the result. When everything is at rest the loop ends and no more frames are requested.
5. If it lands in a Windows folder with "Move files" on, `files/move.js` asks the C# side to move the real file and waits for its answer.

### Where things are

| Folder | What's inside |
| --- | --- |
| `app/` | C# program. Start with `Program.cs` and `Desktop/DesktopWindow.cs`. |
| `app/web/js/` | The page. Start with `main.js`. |
| `app/web/js/physics/` | Physics loop, bodies, outlines, nails, ropes and shelves. |
| `app/web/js/drawing/` | Everything that is painted. |
| `app/web/js/menus/` | Right-click menus. |
| `app/web/js/files/`, `boxes/` | Windows folders, boxes, moving and unzipping files. |
| `app/web/js/gacha/`, `tierlist/` | Gacha machines and tier lists. |
| `app/web/js/shapes/` | Create mode: hand-drawn shapes and water. |
| `tests/` | Automated tests for both halves. |

### Build and test

You need the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) and [Node.js](https://nodejs.org/).

```
dotnet build app -c Release     # the program
dotnet test tests/app           # C# tests
npm ci
npm test                        # JavaScript tests
```

GitHub Actions runs the tests on every change and builds the published ZIP from this code. To check where a downloaded ZIP came from:

```
gh attestation verify EscritorioFisico-0.9.23.zip --repo DiegoAmorin33/escritorio-con-fisicas
```

What changed in each version is in the [changelog](CHANGELOG.md). Found a problem? [Report it](../../issues/new/choose).

## License

The code is under the [MIT license](LICENSE). The components it uses keep their own, listed in [LICENCIAS.txt](app/LICENCIAS.txt).
