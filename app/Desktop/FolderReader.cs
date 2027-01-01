using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>
    /// Sends the page what is inside a folder: first the names, so that it opens at once, and then the icons in batches.
    /// It also watches the open folders, to tell the page when they change.
    /// </summary>
    sealed class FolderReader
    {
        const int IconSize = 96;
        const int IconsPerBatch = 20;
        const int MostFiles = 300;

        /// <summary>When the page asks for so few files it only wants to draw a preview: the folder has not been opened.</summary>
        const int PreviewFiles = 2;

        readonly PageLink page;
        readonly KnownFiles knownFiles;
        readonly BackgroundQueue queue;
        readonly ISynchronizeInvoke window;
        readonly Dictionary<string, FileSystemWatcher> watchers = new Dictionary<string, FileSystemWatcher>(StringComparer.OrdinalIgnoreCase);
        readonly HashSet<string> changedFolders = KnownFiles.NewSet();
        readonly Timer changeTimer = new Timer { Interval = 900 };

        /// <summary>Goes up each time the page loads, to discard readings asked for by the previous one.</summary>
        int pageLoad;

        public FolderReader(PageLink page, KnownFiles knownFiles, BackgroundQueue queue, ISynchronizeInvoke window)
        {
            this.page = page;
            this.knownFiles = knownFiles;
            this.queue = queue;
            this.window = window;
            changeTimer.Tick += (s, e) => AnnounceChanges();
        }

        public void Register(PageMessageRouter router)
        {
            router.On("dir", m => HandleRequest(m));
        }

        /// <summary>Forgets everything, because the page has been loaded again.</summary>
        public void Reset()
        {
            pageLoad++;
            knownFiles.InFolders.Clear();
            foreach (var watcher in watchers.Values)
            {
                watcher.Dispose();
            }
            watchers.Clear();
            changedFolders.Clear();
        }

        /// <summary>Lets go of a folder. While it is being watched, Windows does not let anyone rename it.</summary>
        public void StopWatching(string folder)
        {
            if (watchers.TryGetValue(folder, out var watcher))
            {
                watcher.Dispose();
                watchers.Remove(folder);
                knownFiles.InFolders.Remove(folder);
            }
        }

        /// <summary>Lets go of the folders that no longer exist or are no longer on the desktop.</summary>
        public void StopWatchingMissing()
        {
            var missing = watchers.Keys
                .Where(folder => !knownFiles.IsOnDesktop(folder) && !KnownFiles.IsAllowedFolder(folder))
                .ToArray();
            foreach (var folder in missing)
            {
                StopWatching(folder);
            }
        }

        /// <summary>Only folders of the desktop, or inside them, can be read.</summary>
        void HandleRequest(PageMessage message)
        {
            var folder = message.Text("dir");
            if (folder == null)
            {
                return;
            }
            bool isAllowed = knownFiles.IsOnDesktop(folder) || AllowedFolders.Contains(folder);
            if (!isAllowed || !Directory.Exists(folder))
            {
                page.Send(new { t = "perdida", dir = folder });
                return;
            }
            Read(folder, Math.Max(1, Math.Min(MostFiles, message.Number("max"))));
        }

        void Read(string folder, int maxFiles)
        {
            int requestedBy = pageLoad;
            bool isPreview = maxFiles <= PreviewFiles;
            knownFiles.InFolders.TryGetValue(folder, out var alreadySent);
            if (!isPreview)
            {
                Watch(folder);
            }
            queue.Add(() =>
            {
                List<string> all;
                try
                {
                    all = DesktopFolders.ItemsIn(folder);
                }
                catch (Exception ex)
                {
                    page.RunOnWindow(() => page.ShowNotice(T("No se pudo leer la carpeta: {0}", ex.Message)));
                    return;
                }
                var paths = all.Take(maxFiles).ToList();
                var files = paths.Select(path => new { file = path, name = ShellFile.DisplayName(path), dir = Directory.Exists(path) }).ToArray();
                page.RunOnWindow(() =>
                {
                    if (requestedBy != pageLoad)
                    {
                        return;
                    }
                    if (!isPreview)
                    {
                        knownFiles.InFolders[folder] = new HashSet<string>(paths, StringComparer.OrdinalIgnoreCase);
                    }
                    page.Send(new { t = "dir", dir = folder, max = maxFiles, total = all.Count, files });
                });
                var withoutIcon = paths.Where(path => isPreview || alreadySent == null || !alreadySent.Contains(path)).ToList();
                SendIcons(folder, withoutIcon, requestedBy);
            });
        }

        void SendIcons(string folder, List<string> paths, int requestedBy)
        {
            for (int i = 0; i < paths.Count && requestedBy == pageLoad && !page.IsClosing; i += IconsPerBatch)
            {
                var icons = paths.Skip(i).Take(IconsPerBatch).ToDictionary(path => path, path => FileIcon.ReadAsDataUrl(path, IconSize));
                page.RunOnWindow(() =>
                {
                    if (requestedBy == pageLoad)
                    {
                        page.Send(new { t = "iconos", dir = folder, icons });
                    }
                });
            }
        }

        void Watch(string folder)
        {
            if (watchers.ContainsKey(folder))
            {
                return;
            }
            try
            {
                watchers[folder] = FolderWatchers.ForNames(folder, window, () =>
                {
                    changedFolders.Add(folder);
                    changeTimer.Stop();
                    changeTimer.Start();
                });
            }
            catch (Exception)
            {
                // Without notices, changes will be seen the next time the program is opened
            }
        }

        void AnnounceChanges()
        {
            changeTimer.Stop();
            foreach (var folder in changedFolders.ToArray())
            {
                page.Send(new { t = "cambio", dir = folder });
            }
            changedFolders.Clear();
        }
    }
}
