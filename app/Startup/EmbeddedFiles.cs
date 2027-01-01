using System;
using System.IO;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>
    /// The page and the WebView2 libraries travel inside the .exe and are extracted to a folder of their own.
    /// That way the program works even from inside the ZIP, or if only the .exe is moved.
    /// </summary>
    static class EmbeddedFiles
    {
        const string ResourcePrefix = "pieza/";

        public static void Extract()
        {
            var assembly = typeof(EmbeddedFiles).Assembly;
            foreach (var name in assembly.GetManifestResourceNames().Where(n => n.StartsWith(ResourcePrefix)))
            {
                var relativePath = name.Substring(ResourcePrefix.Length).Replace('/', Path.DirectorySeparatorChar);
                using (var content = assembly.GetManifestResourceStream(name))
                {
                    WriteIfMissing(content, Path.Combine(AppPaths.ProgramFolder, relativePath));
                }
            }
            DeleteOtherVersions();
        }

        static void WriteIfMissing(Stream content, string path)
        {
            if (File.Exists(path) && new FileInfo(path).Length == content.Length)
            {
                return;
            }
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            using (var file = File.Create(path))
            {
                content.CopyTo(file);
            }
        }

        static void DeleteOtherVersions()
        {
            foreach (var folder in Directory.GetDirectories(AppPaths.VersionsFolder))
            {
                if (folder.Equals(AppPaths.ProgramFolder, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }
                try
                {
                    Directory.Delete(folder, true);
                }
                catch (Exception)
                {
                    // In use by another version that is still closing: it goes next time
                }
            }
        }
    }
}
