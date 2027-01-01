using System;
using System.IO;

namespace PhysicsDesktop
{
    /// <summary>Puts a new .exe in the place of the one that is running.</summary>
    static class ExeReplacer
    {
        /// <summary>
        /// Windows does not let anyone overwrite an open .exe, but it does let them rename it: the current one becomes
        /// ".anterior.exe" and the new one takes its place. If something fails, everything stays as it was.
        /// </summary>
        public static void Replace(string newExe, string currentExe)
        {
            var previousExe = Path.Combine(
                Path.GetDirectoryName(currentExe), Path.GetFileNameWithoutExtension(currentExe) + ".anterior.exe");
            var stagedExe = currentExe + ".nuevo";

            // First to the same disk: if there is no room or no permission, it fails here, before touching anything
            File.Copy(newExe, stagedExe, true);
            SetAsideCurrent(currentExe, previousExe, stagedExe);
            try
            {
                File.Move(stagedExe, currentExe);
            }
            catch (Exception)
            {
                File.Move(previousExe, currentExe);
                File.Delete(stagedExe);
                throw;
            }
            TryDelete(newExe);
        }

        static void SetAsideCurrent(string currentExe, string previousExe, string stagedExe)
        {
            try
            {
                if (File.Exists(previousExe))
                {
                    File.Delete(previousExe);
                }
                File.Move(currentExe, previousExe);
            }
            catch (Exception)
            {
                File.Delete(stagedExe);
                throw;
            }
        }

        static void TryDelete(string path)
        {
            try
            {
                File.Delete(path);
            }
            catch (Exception)
            {
                // It will be overwritten next time
            }
        }
    }
}
