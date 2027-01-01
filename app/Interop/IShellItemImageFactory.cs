using System;
using System.Runtime.InteropServices;

namespace PhysicsDesktop
{
    /// <summary>Gives the icon or thumbnail of a file in the size asked for.</summary>
    [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellItemImageFactory
    {
        [PreserveSig]
        int GetImage(ImageSize size, int flags, out IntPtr bitmap);
    }

    [StructLayout(LayoutKind.Sequential)]
    struct ImageSize
    {
        public int Width;
        public int Height;
    }
}
