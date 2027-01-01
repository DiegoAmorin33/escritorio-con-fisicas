using System;
using System.IO;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>What the page asks for that Windows does with its own menus and windows: right click, copy, rename, new file and settings.</summary>
    sealed class WindowsCommands
    {
        readonly Form window;
        readonly PageLink page;
        readonly KnownFiles knownFiles;
        readonly FolderReader folderReader;
        readonly DesktopReader desktopReader;
        readonly FileCommands fileCommands;

        public WindowsCommands(Form window, PageLink page, KnownFiles knownFiles, FolderReader folderReader, DesktopReader desktopReader, FileCommands fileCommands)
        {
            this.window = window;
            this.page = page;
            this.knownFiles = knownFiles;
            this.folderReader = folderReader;
            this.desktopReader = desktopReader;
            this.fileCommands = fileCommands;
        }

        public void Register(PageMessageRouter router)
        {
            router.On("windows", m => RunLater(() => UseMenu(m.OptionalText("file"), m.OptionalText("verbo"))));
            router.On("ajuste", m => RunLater(() => OpenSettings(m.Text("q"))));
            router.On("nueva", m => RunLater(() => CreateNew(m.OptionalText("dir"), m.Has("ext") ? m.Text("ext") : "")));
            router.On("renombrar", m => RunLater(() => Rename(m.OptionalText("file"), m)));
        }

        /// <summary>Runs outside the handling of the message, because an open menu would block the browser.</summary>
        void RunLater(Action action)
        {
            page.RunOnWindow(() =>
            {
                try
                {
                    action();
                }
                catch (Exception ex)
                {
                    page.ShowNotice(T("Windows no pudo hacerlo: {0}", ex.Message));
                }
            });
        }

        /// <param name="path">Empty for the background of the desktop.</param>
        /// <param name="verb">What to do, or null to show the whole menu.</param>
        void UseMenu(string path, string verb)
        {
            bool isBackground = path == "";
            if (!isBackground && !knownFiles.Contains(path))
            {
                return;
            }
            switch (verb)
            {
                case "copiar":
                    CopyOrCut(path, isBackground, cut: false);
                    break;
                case "cortar":
                    CopyOrCut(path, isBackground, cut: true);
                    break;
                case "ruta":
                    CopyPath(path, isBackground);
                    break;
                case null:
                    ShowMenu(path, isBackground);
                    break;
                case "delete":
                case "properties":
                case "paste":
                    ExplorerMenu.RunVerb(window.Handle, MenuPath(path, isBackground), isBackground, verb, Cursor.Position, IsShiftPressed);
                    break;
            }
        }

        static bool IsShiftPressed
        {
            get { return (Control.ModifierKeys & Keys.Shift) != 0; }
        }

        static string MenuPath(string path, bool isBackground)
        {
            return isBackground ? DesktopFolders.Own : path;
        }

        void ShowMenu(string path, bool isBackground)
        {
            var choice = ExplorerMenu.Show(window.Handle, MenuPath(path, isBackground), isBackground, Cursor.Position, IsShiftPressed);
            if (choice == ExplorerMenu.RenameVerb)
            {
                page.Send(new { t = "pedirnombre", file = path, name = ShellFile.DisplayName(path) });
            }
        }

        void CopyOrCut(string path, bool isBackground, bool cut)
        {
            if (isBackground)
            {
                return;
            }
            FileClipboard.Put(path, cut);
            page.ShowNotice(cut ? T("Cortado: pégalo donde quieras") : T("Copiado: pégalo donde quieras"));
        }

        void CopyPath(string path, bool isBackground)
        {
            if (isBackground)
            {
                return;
            }
            Clipboard.SetText("\"" + path + "\"");
            page.ShowNotice(T("Ruta copiada"));
        }

        void OpenSettings(string section)
        {
            if (section == "personalizar")
            {
                fileCommands.Open("ms-settings:personalization", "", null);
            }
            else if (section == "pantalla")
            {
                fileCommands.Open("ms-settings:display", "", null);
            }
        }

        /// <param name="folder">Null for the desktop.</param>
        /// <param name="extension">Empty for a new folder.</param>
        void CreateNew(string folder, string extension)
        {
            if (folder != null && (!knownFiles.Contains(folder) || !Directory.Exists(folder)))
            {
                return;
            }
            var newPath = NewFiles.Create(folder ?? DesktopFolders.Own, extension);
            if (newPath == null)
            {
                return;
            }
            if (folder != null && knownFiles.InFolders.TryGetValue(folder, out var filesInFolder))
            {
                filesInFolder.Add(newPath);
            }
            page.Send(new { t = "creada", dir = newPath, en = folder, name = ShellFile.DisplayName(newPath) });
            if (folder == null)
            {
                desktopReader.SendFiles();
            }
        }

        void Rename(string path, PageMessage message)
        {
            if (!knownFiles.Contains(path))
            {
                return;
            }
            var error = FileMover.Rename(path, message.Text("name"), () => folderReader.StopWatching(path), out string newPath);
            bool isDone = error == null;
            if (isDone)
            {
                knownFiles.Move(path, newPath);
            }
            page.Send(new { t = "renombrado", ok = isDone, old = path, file = newPath, name = isDone ? ShellFile.DisplayName(newPath) : null, error });
        }
    }
}
