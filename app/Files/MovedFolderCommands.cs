using System.IO;
using System.Linq;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Finds again a folder that the page was showing and is no longer in its place: by itself, or asking the user.</summary>
    sealed class MovedFolderCommands
    {
        const int MaxMs = 3000;
        const int MaxNames = 300;
        const double MinimumMatch = .6;

        /// <summary>Lower, because the user has said where it is.</summary>
        const double MinimumMatchWhenChosen = .5;

        readonly PageLink page;
        readonly KnownFiles knownFiles;
        readonly BackgroundQueue queue;

        public MovedFolderCommands(PageLink page, KnownFiles knownFiles, BackgroundQueue queue)
        {
            this.page = page;
            this.knownFiles = knownFiles;
            this.queue = queue;
        }

        public void Register(PageMessageRouter router)
        {
            router.On("hallar", m => FindAlone(m.Text("dir"), ContentsOf(m)));
            router.On("elegir", m => page.RunOnWindow(() => AskUser(m.Text("dir"), ContentsOf(m))));
        }

        /// <summary>Names of what the folder had inside when it was last seen.</summary>
        static string[] ContentsOf(PageMessage message)
        {
            return message.OptionalTexts("nombres").Take(MaxNames).ToArray();
        }

        /// <summary>Looks on the desktop and beside the folders that the user pointed to other times.</summary>
        void FindAlone(string oldPath, string[] contents)
        {
            if (string.IsNullOrEmpty(oldPath))
            {
                return;
            }
            var roots = DesktopFolders.All();
            var chosenBefore = AllowedFolders.Chosen();
            queue.Add(() =>
            {
                var finder = new MovedFolderFinder(oldPath, contents, MinimumMatch);
                foreach (var folder in chosenBefore)
                {
                    finder.LookBeside(folder);
                }
                foreach (var root in roots)
                {
                    finder.LookInside(root, includeItself: false);
                }
                var newPath = finder.Find(MaxMs, () => page.IsClosing);
                page.RunOnWindow(() =>
                {
                    AllowIfFound(newPath);
                    page.Send(new { t = "hallada", ok = newPath != null, dir = oldPath, a = newPath, name = NameOf(newPath), arriba = IsOnDesktop(newPath) });
                });
            });
        }

        /// <summary>The user chooses a folder, which can be the one we want or one that contains it.</summary>
        void AskUser(string oldPath, string[] contents)
        {
            if (string.IsNullOrEmpty(oldPath))
            {
                return;
            }
            var chosen = ShowFolderDialog(Path.GetFileName(oldPath));
            if (chosen == null)
            {
                return;
            }
            queue.Add(() =>
            {
                var finder = new MovedFolderFinder(oldPath, contents, MinimumMatchWhenChosen);
                finder.LookInside(chosen, includeItself: true);
                var newPath = finder.Find(MaxMs, () => page.IsClosing);
                page.RunOnWindow(() =>
                {
                    AllowIfFound(newPath);
                    page.Send(new { t = "hallada", ok = newPath != null, elegida = true, dir = oldPath, a = newPath, name = NameOf(newPath), arriba = IsOnDesktop(newPath) });
                });
            });
        }

        static string ShowFolderDialog(string folderName)
        {
            using (var owner = DialogOwner.Show())
            using (var dialog = new FolderBrowserDialog())
            {
                dialog.Description = T("¿Dónde está ahora la carpeta “{0}”?", folderName);
                dialog.ShowNewFolderButton = false;
                return dialog.ShowDialog(owner) == DialogResult.OK ? dialog.SelectedPath : null;
            }
        }

        static void AllowIfFound(string path)
        {
            if (path != null)
            {
                AllowedFolders.Allow(path);
            }
        }

        static string NameOf(string path)
        {
            return path == null ? null : ShellFile.DisplayName(path);
        }

        bool IsOnDesktop(string path)
        {
            return path != null && knownFiles.IsOnDesktop(path);
        }
    }
}
