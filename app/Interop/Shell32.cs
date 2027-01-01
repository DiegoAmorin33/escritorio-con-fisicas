using System;
using System.Runtime.InteropServices;

namespace PhysicsDesktop
{
    /// <summary>Functions of the Windows shell: what Explorer knows about files.</summary>
    static class Shell32
    {
        // SHGetFileInfo
        public const uint InfoIcon = 0x100;
        public const uint InfoDisplayName = 0x200;

        /// <summary>SHObjectProperties: the object is a file path.</summary>
        public const uint ObjectIsFilePath = 2;

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct FileInfo
        {
            public IntPtr Icon;
            public int IconIndex;
            public uint Attributes;

            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
            public string DisplayName;

            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 80)]
            public string TypeName;
        }

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        public static extern IntPtr SHGetFileInfo(string path, uint attributes, ref FileInfo info, uint size, uint flags);

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        public static extern bool SHObjectProperties(IntPtr window, uint objectType, string name, string page);

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        public static extern int SHCreateItemFromParsingName(string path, IntPtr bindContext, ref Guid interfaceId, out IShellItemImageFactory item);

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        public static extern int SHCreateItemFromParsingName(string path, IntPtr bindContext, ref Guid interfaceId, [MarshalAs(UnmanagedType.IUnknown)] out object item);

        /// <summary>Compares names as Explorer does: "2" goes before "10".</summary>
        [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)]
        public static extern int StrCmpLogicalW(string first, string second);
    }
}
