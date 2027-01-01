using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Threading.Tasks;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>What the page can ask to do with files: open, move, undo and extract. Always and only with files it already knows.</summary>
    sealed class FileCommands
    {
        const int CancelledByUser = 1223;

        readonly PageLink page;
        readonly KnownFiles knownFiles;
        readonly DesktopReader desktopReader;

        /// <summary>Moves done since the page loaded, as pairs of paths, to be able to undo them.</summary>
        readonly Stack<KeyValuePair<string, string>> movesDone = new Stack<KeyValuePair<string, string>>();

        readonly HashSet<string> beingExtracted = KnownFiles.NewSet();

        public FileCommands(PageLink page, KnownFiles knownFiles, DesktopReader desktopReader)
        {
            this.page = page;
            this.knownFiles = knownFiles;
            this.desktopReader = desktopReader;
        }

        public void Register(PageMessageRouter router)
        {
            router.On("open", m => OpenFile(m.Text("file")));
            router.On("recycle", m => Open("explorer.exe", "shell:RecycleBinFolder", null));
            router.On("mostrar", m => ShowInExplorer(m.Text("file")));
            router.On("mover", m => _ = Move(m.Number("id"), m.Text("file"), m.Text("a")));
            router.On("deshacer", m => _ = Undo());
            router.On("descomprimir", m => _ = Extract(m.Text("file")));
        }

        public void ForgetMoves()
        {
            movesDone.Clear();
        }

        /// <summary>Opens something with the program that Windows uses for it.</summary>
        public void Open(string target, string arguments, string workingFolder)
        {
            try
            {
                ProcessLauncher.OpenWithWindows(target, arguments, workingFolder);
            }
            catch (Win32Exception ex) when (ex.NativeErrorCode == CancelledByUser)
            {
                // The user said no when Windows asked for permission
            }
            catch (Exception ex)
            {
                page.ShowNotice(T("No se pudo abrir: {0}", ex.Message));
            }
        }

        void OpenFile(string path)
        {
            if (knownFiles.Contains(path))
            {
                Open(path, "", Path.GetDirectoryName(path));
            }
        }

        void ShowInExplorer(string path)
        {
            if (knownFiles.Contains(path) && !path.Contains("\""))
            {
                Open("explorer.exe", "/select,\"" + path + "\"", null);
            }
        }

        /// <param name="id">Number that the page gave to this move, to recognise the answer.</param>
        /// <param name="targetFolder">Empty for the desktop.</param>
        async Task Move(int id, string path, string targetFolder)
        {
            string error;
            string newPath = null;
            bool isAllowed = targetFolder != null && knownFiles.Contains(path)
                && (targetFolder == "" || knownFiles.Contains(targetFolder));
            if (isAllowed)
            {
                newPath = Path.Combine(targetFolder == "" ? DesktopFolders.Own : targetFolder, Path.GetFileName(path));
                error = await Task.Run(() => FileMover.Move(path, newPath));
            }
            else
            {
                error = T("Ese archivo ya no está donde estaba");
            }
            if (error == null)
            {
                movesDone.Push(new KeyValuePair<string, string>(path, newPath));
                knownFiles.Move(path, newPath);
            }
            page.Send(new { t = "movido", id, ok = error == null, file = newPath, error });
        }

        async Task Undo()
        {
            if (movesDone.Count == 0)
            {
                page.Send(new { t = "deshecho", ok = false, error = T("no queda nada por deshacer") });
                return;
            }
            var move = movesDone.Pop();
            string original = move.Key;
            string current = move.Value;
            var error = await Task.Run(() => FileMover.Move(current, original));
            if (error == null)
            {
                knownFiles.Move(current, original);
            }
            page.Send(new { t = "deshecho", ok = error == null, file = original, old = current, error });
        }

        async Task Extract(string path)
        {
            if (path == null || !knownFiles.IsOnDesktop(path) || !ArchiveExtractor.CanExtract(path) || !beingExtracted.Add(path))
            {
                return;
            }
            var result = await Task.Run(() => ArchiveExtractor.Extract(path, progress => ReportProgress(path, progress)));
            beingExtracted.Remove(path);
            if (page.IsClosing)
            {
                return;
            }
            bool isDone = result.Error == null;
            page.Send(new { t = "descomprimido", file = path, ok = isDone, dir = result.Folder, n = result.FileCount, error = result.Error });
            if (isDone)
            {
                desktopReader.SendFiles();
            }
        }

        void ReportProgress(string path, double progress)
        {
            try
            {
                page.RunOnWindow(() => page.Send(new { t = "avance", file = path, p = progress }));
            }
            catch (InvalidOperationException)
            {
                // The window has closed
            }
        }
    }
}
