using System.IO;
using System.Linq;
using System.Text;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>Argument "--probar": without opening any window, writes what is read from the desktop to a text file.</summary>
    static class DiagnosticReport
    {
        public static void Write()
        {
            var report = new StringBuilder();
            foreach (var folder in DesktopFolders.All())
            {
                report.AppendLine("carpeta " + folder);
            }
            foreach (var path in DesktopFolders.Items())
            {
                report.AppendLine(Describe(path, 128));
            }
            foreach (var folder in DesktopFolders.Items().Where(Directory.Exists))
            {
                foreach (var path in DesktopFolders.ItemsIn(folder))
                {
                    report.AppendLine("  dentro de " + Path.GetFileName(folder) + ": " + Describe(path, 96));
                }
            }
            report.AppendLine("fondo " + Wallpaper.ReadAsDataUrl(Screen.PrimaryScreen.Bounds.Size).Length);
            File.WriteAllText(Path.Combine(Path.GetTempPath(), "EscritorioFisico-prueba.txt"), report.ToString());
        }

        static string Describe(string path, int iconSize)
        {
            return ShellFile.DisplayName(path) + " | icono " + FileIcon.ReadAsDataUrl(path, iconSize).Length;
        }
    }
}
