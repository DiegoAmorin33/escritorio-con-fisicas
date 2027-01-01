using System;
using System.IO;

namespace PhysicsDesktop
{
    /// <summary>
    /// The "downloaded from the internet" mark, which Windows keeps in a hidden stream of the file.
    /// It is passed on to what is extracted, so that Windows still warns before running it.
    /// </summary>
    static class InternetMark
    {
        const string StreamName = ":Zone.Identifier";
        const int MaxBytes = 4096;

        public static void Copy(string from, string[] to)
        {
            var mark = Read(from);
            if (mark == null)
            {
                return;
            }
            foreach (var path in to)
            {
                Write(path, mark);
            }
        }

        /// <summary>Uses CreateFile because .NET Framework does not accept paths of streams. Null if there is no mark.</summary>
        static byte[] Read(string path)
        {
            using (var handle = Kernel32.CreateFile(path + StreamName, Kernel32.GenericRead, Kernel32.ShareRead, IntPtr.Zero, Kernel32.OpenExisting, 0, IntPtr.Zero))
            {
                if (handle.IsInvalid)
                {
                    return null;
                }
                using (var stream = new FileStream(handle, FileAccess.Read))
                {
                    var mark = new byte[MaxBytes];
                    int length = stream.Read(mark, 0, mark.Length);
                    Array.Resize(ref mark, length);
                    return length > 0 ? mark : null;
                }
            }
        }

        static void Write(string path, byte[] mark)
        {
            using (var handle = Kernel32.CreateFile(path + StreamName, Kernel32.GenericWrite, Kernel32.ShareNothing, IntPtr.Zero, Kernel32.CreateAlways, 0, IntPtr.Zero))
            {
                if (handle.IsInvalid)
                {
                    return;
                }
                using (var stream = new FileStream(handle, FileAccess.Write))
                {
                    stream.Write(mark, 0, mark.Length);
                }
            }
        }
    }
}
