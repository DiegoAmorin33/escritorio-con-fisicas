# Changelog

The most important changes in each version, newest first. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Entries up to 0.9.21 were reconstructed by comparing the published builds. Their dates are build dates.

## [0.9.23] - 2027-01-01

### Added
- The program is started and checked on a real Windows by GitHub Actions.

### Fixed
- If the program and its watcher are ended together from Task Manager, the next start gives the Windows icons back.
- After Windows+D the usage box stays in sight.

## [0.9.22] - 2026-12-31

### Added
- Themes: save the look of your desktop to a file and open the ones others share. They contain no icons, names or Windows wallpaper.
- [Browser demo](https://diegoamorin33.github.io/escritorio-con-fisicas/): the same page, with a simulated Windows.
- Automated tests for the page and for the Windows program.
- Builds produced by GitHub Actions from the published code.

### Changed
- The code is split into modules, and its names and comments are now in English. It is published under the MIT license.

### Fixed
- Page files are served from a folder per version, so versions never mix in the browser cache.
- You can change only the capitals of a file or folder name.
- On touch screens, lifting your finger after a long press no longer picks a menu option.
- Making a rope longer lowers the icon instead of raising it.

## [0.9.21] - 2026-12-31

### Added
- The program is available in Spanish, English, Portuguese, French, German and Italian. It starts in the language of Windows, and you can change it in Settings.

## [0.9.20] - 2026-12-31

### Added
- Automatic updates: once a day it checks GitHub, downloads a new version and gets it ready for the next start. You can turn this off.
- "Check for updates" on the icon next to the clock.
- The previous version is kept next to the new one in case of problems.

### Changed
- All third-party licenses are now in a single file.

## [0.9.19] - 2026-12-31

### Added
- Pointing at the icon next to the clock shows processor and memory use, plus the average for the last pause.
- Optional usage box that stays on screen and can be dragged.

## [0.9.18] - 2026-12-30

### Added
- Choose the font for gacha prizes: eight included fonts or any font installed in Windows.
- Use one gacha's font in all of them.

## [0.9.17] - 2026-12-30

### Added
- The desktop pauses while a window or game is on top. In Settings you can make it pause only when fully covered, or never.
- Daily backups of how everything is arranged, keeping the last seven.
- Restore a backup, save one to a file or open one from a file.

### Changed
- If "Start with Windows" was on, opening the new version now makes that version the one that starts.

## [0.9.16] - 2026-12-30

### Changed
- Gacha tier lists now use one design: a colored strip across the top of each tier with its name and odds.

### Removed
- The design picker added in 0.9.15.

## [0.9.15] - 2026-12-30

### Added
- Four designs to choose from for tier names and odds in a gacha.

### Changed
- Tier names use the largest text size that fits.

## [0.9.14] - 2026-12-30

### Added
- Tier names can be up to 60 characters long (previously 12).
- Set the width of tier names by dragging the divider or from the menu.

### Changed
- On the desktop, the name area widens by itself and long names wrap onto several lines.

## [0.9.13] - 2026-12-30

### Added
- When a folder moves within the desktop, the program finds it and keeps its tier list or gacha order.
- "Find its folder…" for folders moved elsewhere. It only accepts a folder with the same contents.

## [0.9.12] - 2026-12-29

### Added
- Draw your own shapes: rectangles, circles, triangles, semicircles or freehand, solid or hollow. Icons collide with their exact outline.
- Merge, cut, trim or join shapes, and let them fall and float.
- Water that moves when touched, fills the screen or a hollow shape, and can have constant waves.
- Five ways for things to behave in water, from floating to sinking.

### Changed
- Ten depth levels instead of five.
- Things that don't fit where they are move to the nearest free spot.

## [0.9.11] - 2026-12-29

### Added
- Color, opacity and blur for open folders, for one folder or all of them.
- Separate colors for the parts of folders, the bin and gacha machines.
- Apply the same look to all desktop folders at once.

## [0.9.10] - 2026-12-29

### Added
- Select several things at once by dragging a box, with Ctrl + click or with Ctrl + A, then move them together.
- Arrange a selection in a row, or create a shelf, box, tier list or gacha with it already inside.
- Undo and redo with Ctrl + Z and Ctrl + Y, up to 40 steps.
- Search the desktop, your boxes and inside your folders by typing or with Ctrl + F.

## [0.9.9] - 2026-12-29

### Added
- "New" menu that creates real folders and files: text, plus Word, Excel, PowerPoint or Paint if installed.
- Desktop tier lists can fold away to the edge of the screen and open on hover.
- Idle opacity and collision depth for desktop tier lists.

### Changed
- New gacha animation: the capsule drops, shakes and opens, and the prize flies to the center.
- Unzipped folders appear in a free spot next to the original file.

## [0.9.8] - 2026-12-29

### Added
- More slot machine and capsule machine models, with several capsule styles.
- New folder looks: folder, chest, suitcase, drawers, safe, cartridge, gift or your own image.
- More wood textures.
- With Icon Changer open, clicking a folder or shortcut sends it there.

### Changed
- One click selects a folder and a double click opens it.

## [0.9.7] - 2026-12-29

### Added
- Open folders inside other folders without leaving the desktop, with a button to go back.
- Put an inner folder on the desktop as a box, tier list or gacha. The files stay where they are.

## [0.9.6] - 2026-12-29

### Added
- Pendulums can hold from 1 to 10 icons (previously always 5), and you can change the number later.

## [0.9.5] - 2026-12-29

### Changed
- Folders shown with their own icon now collide with the visible picture, not with the empty space around it or the name.

## [0.9.4] - 2026-12-29

### Changed
- Turning physics on or off no longer moves anything. Each thing stays put until you grab it, hit it or remove what holds it up.
- Shelves and nails stay visible with physics off.

## [0.9.3] - 2026-12-29

### Added
- A message explains how to turn physics back on when it is off.

### Changed
- Turning physics back on returns everything to where it was.
- With names turned off, an icon's name still shows when you point at it or select it.

## [0.9.2] - 2026-12-29

### Added
- If the program can't start normally, it tries other ways, including without the graphics card.

## [0.9.1] - 2026-12-29

### Changed
- The whole program is now a single `.exe`, with no loose files that have to stay next to it.

## [0.9] - 2026-12-29

### Added
- A log file records what happened when the program doesn't start.
- If another version is already open, it offers to close it.

## [0.8] - 2026-12-29

### Added
- Light or dark menu, or the same as Windows.

## [0.7] - 2026-12-29

### Added
- Windows options in the menu: copy, cut, paste, rename, delete and properties.
- "All options" opens the full Windows menu.
- Create a new folder from the desktop.

## [0.6] - 2026-12-29

### Added
- Extract `.zip` files into a new folder from the menu, with an animation. `.rar` and `.7z` work if Windows supports them.
- Folders that have their own icon are shown with it.
- "Change icon" for folders and shortcuts.

## [0.5] - 2026-12-29

### Changed
- Redesigned menu with icons, submenus, quick buttons and sliders. It follows the light or dark mode of Windows.

## [0.4] - 2026-12-28

### Added
- "Move files" mode: putting things in or out of a folder moves the real files. It is off at every start and shows a notice while on.
- Undo for file moves. A file with the same name is never replaced.

## [0.3] - 2026-12-28

### Added
- Desktop folders appear as boxes that open in place, and can become tier lists, gacha machines or normal icons.
- Copy a folder to get another view of it without duplicating any files.

## [0.2] - 2026-12-28

### Added
- Wallpaper Engine backgrounds show behind the icons.
- Selected icons are highlighted, and icons play a short animation when opened.

### Changed
- Icons inside an open box now need a double click to open.

## [0.1] - 2026-12-28

First test version.

### Added
- Desktop icons with weight that you can grab, throw and pile up, with adjustable gravity and bounce.
- Shelves, ramps, nails and pendulums.
- Boxes, tier lists and gacha machines with odds.
- A bin that hides icons without deleting the files.
- Mark parts of the wallpaper as surfaces or obstacles.
- Switch back to the normal desktop, or start with Windows, from the icon next to the clock.
