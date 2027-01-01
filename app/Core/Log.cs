using System;
using System.IO;
using System.Threading;

namespace PhysicsDesktop
{
    /// <summary>Log of the last start, to find out what happened if something fails. It is in Spanish because users read it.</summary>
    static class Log
    {
        const int Attempts = 4;
        const int MaxBytes = 200000;

        /// <summary>Adds a line, or starts the file again. It retries because two processes write to it, and it never throws.</summary>
        public static void Write(string text, bool startNew = false)
        {
            for (int i = 0; i < Attempts; i++)
            {
                try
                {
                    Directory.CreateDirectory(AppPaths.DataFolder);
                    var line = DateTime.Now.ToString("HH:mm:ss.fff ") + text + Environment.NewLine;
                    if (startNew)
                    {
                        File.WriteAllText(AppPaths.LogFile, line);
                    }
                    else if (new FileInfo(AppPaths.LogFile).Length < MaxBytes)
                    {
                        File.AppendAllText(AppPaths.LogFile, line);
                    }
                    return;
                }
                catch (Exception)
                {
                    Thread.Sleep(20);
                }
            }
        }
    }
}
