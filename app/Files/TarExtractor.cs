using System;
using System.Diagnostics;
using System.IO;

namespace PhysicsDesktop
{
    /// <summary>Extracts .rar and .7z files with the tar.exe that comes with Windows. Only recent versions of Windows 11 understand them.</summary>
    static class TarExtractor
    {
        public static void Extract(string archivePath, string folder)
        {
            var tarPath = Path.Combine(Environment.SystemDirectory, "tar.exe");
            if (!File.Exists(tarPath))
            {
                throw new ExtractionException("tu Windows no sabe abrir este formato");
            }
            var options = new ProcessStartInfo(tarPath, "-xf \"" + archivePath + "\" -C \"" + folder + "\"")
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardInput = true,
                RedirectStandardError = true
            };
            using (var tar = Process.Start(options))
            {
                tar.StandardInput.Close(); // So that it fails instead of waiting for a password
                tar.StandardError.ReadToEnd();
                tar.WaitForExit();
                if (tar.ExitCode != 0)
                {
                    throw new ExtractionException("tiene contraseña o Windows no lo entiende");
                }
            }
        }
    }
}
