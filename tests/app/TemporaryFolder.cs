using System;
using System.IO;

namespace PhysicsDesktop.Tests
{
    /// <summary>A folder for one test, deleted at the end.</summary>
    sealed class TemporaryFolder : IDisposable
    {
        public string Path { get; } = Directory.CreateTempSubdirectory("desktop-tests-").FullName;

        /// <summary>Creates a file, with the folders it needs. Use "/" to separate them.</summary>
        public string AddFile(string relativePath, string content = "")
        {
            var path = PathOf(relativePath);
            Directory.CreateDirectory(System.IO.Path.GetDirectoryName(path));
            File.WriteAllText(path, content);
            return path;
        }

        public string PathOf(string relativePath)
        {
            return System.IO.Path.Combine(Path, relativePath.Replace('/', System.IO.Path.DirectorySeparatorChar));
        }

        public void Dispose()
        {
            Directory.Delete(Path, true);
        }
    }
}
