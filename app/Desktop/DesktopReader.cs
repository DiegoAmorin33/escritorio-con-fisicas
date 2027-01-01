using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>Sends the desktop to the page: its files with their icons, and the wallpaper. It sends it again when something changes.</summary>
    sealed class DesktopReader
    {
        // Types of message. The first one is everything the page needs to start.
        const string Start = "inicio";
        const string Files = "files";
        const string WallpaperOnly = "wall";

        const int IconSize = 128;
        const double ShortestWaitSeconds = 6;
        const double LongestWaitSeconds = 300;
        const double WaitWhileChangingSeconds = 5;

        readonly PageLink page;
        readonly KnownFiles knownFiles;
        readonly FolderReader folderReader;
        readonly AnimatedWallpaper animatedWallpaper;
        readonly ISynchronizeInvoke window;
        readonly List<FileSystemWatcher> watchers = new List<FileSystemWatcher>();

        /// <summary>Waits for the changes to stop, because they usually come in groups.</summary>
        readonly System.Windows.Forms.Timer changeTimer = new System.Windows.Forms.Timer { Interval = 900 };
        readonly System.Windows.Forms.Timer appearanceTimer = new System.Windows.Forms.Timer { Interval = 900 };

        /// <summary>Folders from inside others that the user put on the desktop as if they were in it.</summary>
        string[] linkedFolders = new string[0];

        int lastTurn;
        string lastSentFiles;
        DateTime lastAppearanceCheck;
        DateTime changingUntil;
        double waitSeconds = ShortestWaitSeconds;

        public DesktopReader(PageLink page, KnownFiles knownFiles, FolderReader folderReader, AnimatedWallpaper animatedWallpaper, ISynchronizeInvoke window)
        {
            this.page = page;
            this.knownFiles = knownFiles;
            this.folderReader = folderReader;
            this.animatedWallpaper = animatedWallpaper;
            this.window = window;
            changeTimer.Tick += (s, e) =>
            {
                changeTimer.Stop();
                SendFiles();
            };
        }

        public void Register(PageMessageRouter router)
        {
            router.On("enlaces", m => SetLinkedFolders(m.Texts("dirs")));
        }

        public void SendStart()
        {
            linkedFolders = new string[0];
            Send(Start);
        }

        public void SendFiles()
        {
            Send(Files);
        }

        public void SendWallpaper()
        {
            Send(WallpaperOnly);
        }

        /// <summary>Notices new, deleted and renamed files. It does nothing if they were already being watched.</summary>
        public void WatchFiles()
        {
            if (watchers.Count > 0)
            {
                return;
            }
            foreach (var folder in DesktopFolders.All())
            {
                watchers.Add(FolderWatchers.ForNames(folder, window, Restart(changeTimer)));
            }
        }

        /// <summary>
        /// Notices when something on the desktop may look different, for example with another icon, and reads it again.
        /// (Asking Windows for this with SHChangeNotifyRegister made the program crash.)
        /// </summary>
        public void WatchAppearance()
        {
            appearanceTimer.Tick += (s, e) => CheckAppearance();
            foreach (var folder in DesktopFolders.All())
            {
                watchers.Add(FolderWatchers.ForAppearance(folder, window, () =>
                {
                    if (page.IsReady)
                    {
                        appearanceTimer.Start();
                    }
                }));
            }
        }

        /// <summary>Checks often for a few minutes, because the user is choosing an icon.</summary>
        public void ExpectAppearanceChanges()
        {
            changingUntil = DateTime.UtcNow.AddMinutes(3);
            appearanceTimer.Start();
        }

        public void Stop()
        {
            appearanceTimer.Stop();
            foreach (var watcher in watchers)
            {
                watcher.Dispose();
            }
        }

        static Action Restart(System.Windows.Forms.Timer timer)
        {
            return () =>
            {
                timer.Stop();
                timer.Start();
            };
        }

        void SetLinkedFolders(IEnumerable<string> folders)
        {
            linkedFolders = folders.Where(AllowedFolders.Contains).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
            SendFiles();
        }

        void CheckAppearance()
        {
            bool isChanging = DateTime.UtcNow < changingUntil;
            double secondsSinceLast = (DateTime.UtcNow - lastAppearanceCheck).TotalSeconds;
            if (secondsSinceLast < (isChanging ? WaitWhileChangingSeconds : waitSeconds))
            {
                return;
            }
            if (!isChanging)
            {
                appearanceTimer.Stop();
            }
            lastAppearanceCheck = DateTime.UtcNow;
            SendFiles();
        }

        /// <summary>Reading the icons can take a while, so it is done outside the thread of the window.</summary>
        void Send(string type)
        {
            if (type != Start && !page.IsReady)
            {
                return;
            }
            int turn = ++lastTurn;
            bool isAnimated = animatedWallpaper.IsActive;
            var linked = linkedFolders;
            var screen = Screen.PrimaryScreen;
            var screenBounds = screen.Bounds;
            var workingArea = screen.WorkingArea;
            var backColor = ColorTranslator.ToHtml(Color.FromArgb(SystemColors.Desktop.ToArgb()));
            var thread = new Thread(() =>
            {
                HashSet<string> paths = null;
                object[] files = null;
                string wall = null;
                if (type != WallpaperOnly)
                {
                    paths = KnownFiles.NewSet();
                    files = ReadFiles(paths, linked);
                }
                if (type != Files)
                {
                    wall = Wallpaper.ReadAsDataUrl(screenBounds.Size);
                }
                var message = CreateMessage(type, files, wall, backColor, RelativeArea(screenBounds, workingArea), isAnimated);
                try
                {
                    page.RunOnWindow(() => Deliver(type, message, paths, turn));
                }
                catch (InvalidOperationException)
                {
                    // The window closed while reading
                }
            });
            thread.IsBackground = true;
            thread.SetApartmentState(ApartmentState.STA);
            thread.Start();
        }

        /// <summary>The position of the whole screen, measured in parts of the area that the taskbar leaves free. The page uses it to place the wallpaper.</summary>
        static object RelativeArea(Rectangle screen, Rectangle workingArea)
        {
            return new
            {
                x = (double)(screen.X - workingArea.X) / workingArea.Width,
                y = (double)(screen.Y - workingArea.Y) / workingArea.Height,
                w = (double)screen.Width / workingArea.Width,
                h = (double)screen.Height / workingArea.Height
            };
        }

        static object CreateMessage(string type, object[] files, string wall, string backColor, object area, bool isAnimated)
        {
            switch (type)
            {
                case Files:
                    return new { t = type, files };
                case WallpaperOnly:
                    return new { t = type, wall, back = backColor, area, vivo = isAnimated };
                default:
                    return new
                    {
                        t = type,
                        files,
                        wall,
                        back = backColor,
                        area,
                        vivo = isAnimated,
                        copiar = BackupStore.IsDue(isOpening: true),
                        idioma = Translations.Language,
                        elegido = Translations.ChosenLanguage
                    };
            }
        }

        /// <summary>Describes what is on the desktop, and then the linked folders that are not really on it. Adds to "paths" the former only.</summary>
        static object[] ReadFiles(HashSet<string> paths, string[] linked)
        {
            var files = new List<object>();
            foreach (var path in DesktopFolders.Items())
            {
                paths.Add(path);
                bool isFolder = Directory.Exists(path);
                files.Add(new
                {
                    file = path,
                    name = ShellFile.DisplayName(path),
                    icon = FileIcon.ReadAsDataUrl(path, IconSize),
                    dir = isFolder,
                    own = isFolder && FileIcon.IsCustomized(path)
                });
            }
            foreach (var path in linked.Where(p => Directory.Exists(p) && !paths.Contains(p)))
            {
                files.Add(new
                {
                    file = path,
                    name = ShellFile.DisplayName(path),
                    icon = FileIcon.ReadAsDataUrl(path, IconSize),
                    dir = true,
                    own = FileIcon.IsCustomized(path),
                    enlace = true
                });
            }
            return files.ToArray();
        }

        /// <summary>Sends what was read, unless there is a more recent reading.</summary>
        void Deliver(string type, object message, HashSet<string> paths, int turn)
        {
            if (paths != null)
            {
                if (turn != lastTurn && type == Files)
                {
                    return;
                }
                knownFiles.SetDesktop(paths);
                folderReader.StopWatchingMissing();
            }
            if (type == Files)
            {
                SendFilesIfChanged(page.Serialize(message));
                return;
            }
            lastSentFiles = null;
            page.Send(message);
        }

        /// <summary>If Windows keeps warning but nothing changes, it is checked less and less often.</summary>
        void SendFilesIfChanged(string message)
        {
            bool isSame = message == lastSentFiles;
            lastSentFiles = message;
            waitSeconds = isSame ? Math.Min(LongestWaitSeconds, waitSeconds * 2) : ShortestWaitSeconds;
            if (!isSame)
            {
                page.SendSerialized(message);
            }
        }
    }
}
