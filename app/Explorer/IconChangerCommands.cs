using System;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Changes the icon of a file: with Icon Changer, a separate program, if it is installed. Otherwise, with the window of Windows.</summary>
    sealed class IconChangerCommands
    {
        const int ConnectionTimeoutMs = 150;

        /// <summary>Besides folders, the only files whose icon can be changed.</summary>
        static readonly string[] Extensions = { ".lnk", ".url", ".exe" };

        readonly Form window;
        readonly PageLink page;
        readonly KnownFiles knownFiles;
        readonly DesktopReader desktopReader;

        public IconChangerCommands(Form window, PageLink page, KnownFiles knownFiles, DesktopReader desktopReader)
        {
            this.window = window;
            this.page = page;
            this.knownFiles = knownFiles;
            this.desktopReader = desktopReader;
        }

        public void Register(PageMessageRouter router)
        {
            router.On("icono", m => ChangeIcon(m.Text("file")));
            router.On("elegido", m => TellIconChanger(m.Text("file")));
        }

        void ChangeIcon(string path)
        {
            if (!knownFiles.Contains(path))
            {
                return;
            }
            desktopReader.ExpectAppearanceChanges();
            var iconChanger = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"CambiarIcono\CambiarIcono.exe");
            try
            {
                if (File.Exists(iconChanger))
                {
                    ProcessLauncher.Start(iconChanger, "\"" + path + "\"");
                    return;
                }
                ShellFile.ShowProperties(window.Handle, path);
                page.ShowNotice(Directory.Exists(path)
                    ? T("En la pestaña Personalizar, pulsa “Cambiar icono”")
                    : T("Pulsa “Cambiar icono” en la pestaña del acceso directo"));
            }
            catch (Exception ex)
            {
                page.ShowNotice(T("No se pudo abrir: {0}", ex.Message));
            }
        }

        /// <summary>If the window of Icon Changer is open, it receives what is selected here, just as it does with clicks in Explorer.</summary>
        void TellIconChanger(string path)
        {
            if (!knownFiles.Contains(path) || !CanChangeIcon(path))
            {
                return;
            }
            Task.Run(() =>
            {
                try
                {
                    SendToIconChanger(path);
                    page.RunOnWindow(desktopReader.ExpectAppearanceChanges);
                }
                catch (Exception ex) when (ex is TimeoutException || ex is IOException || ex is UnauthorizedAccessException || ex is InvalidOperationException)
                {
                    // It is not open
                }
            });
        }

        static bool CanChangeIcon(string path)
        {
            return Directory.Exists(path) || Extensions.Contains((Path.GetExtension(path) ?? "").ToLowerInvariant());
        }

        static void SendToIconChanger(string path)
        {
            using (var current = Process.GetCurrentProcess())
            {
                var pipeName = "CambiarIcono-" + current.SessionId + "-" + Environment.UserName;
                using (var pipe = new NamedPipeClientStream(".", pipeName, PipeDirection.Out))
                {
                    pipe.Connect(ConnectionTimeoutMs);
                    using (var writer = new StreamWriter(pipe))
                    {
                        writer.Write(path);
                    }
                }
            }
        }
    }
}
