using System;
using System.Runtime.InteropServices;

namespace PhysicsDesktop
{
    /// <summary>Functions of the Windows compositor, which mixes all the windows on the screen.</summary>
    static class DwmApi
    {
        /// <summary>Attribute that says whether a window is hidden: on another virtual desktop, or a suspended app.</summary>
        public const int CloakedAttribute = 14;

        public const uint BlurEnableAndRegion = 3;

        [StructLayout(LayoutKind.Sequential)]
        public struct BlurBehind
        {
            public uint Flags;
            public bool Enable;
            public IntPtr Region;
            public bool TransitionOnMaximized;
        }

        [DllImport("dwmapi.dll")]
        public static extern int DwmEnableBlurBehindWindow(IntPtr window, ref BlurBehind blur);

        [DllImport("dwmapi.dll")]
        public static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out int value, int size);
    }
}
