using System;
using System.Runtime.InteropServices;
using System.Text;

namespace PhysicsDesktop
{
    // COM interfaces needed to show the right-click menu of Windows.
    // The order of the methods is part of each interface, so the ones that are not used must be there too.

    /// <summary>A file or folder, as the shell sees it.</summary>
    [ComImport, Guid("43826d1e-e718-42ee-bc55-a1e261c37bfe"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellItem
    {
        [PreserveSig]
        int BindToHandler(IntPtr bindContext, ref Guid handlerId, ref Guid interfaceId, [MarshalAs(UnmanagedType.IUnknown)] out object handler);
    }

    /// <summary>A folder, which can give the menu of its background.</summary>
    [ComImport, Guid("000214e6-0000-0000-c000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellFolder
    {
        void Unused1();
        void Unused2();
        void Unused3();
        void Unused4();
        void Unused5();

        [PreserveSig]
        int CreateViewObject(IntPtr window, ref Guid interfaceId, [MarshalAs(UnmanagedType.IUnknown)] out object view);
    }

    /// <summary>A right-click menu.</summary>
    [ComImport, Guid("000214e4-0000-0000-c000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IContextMenu
    {
        [PreserveSig]
        int QueryContextMenu(IntPtr menu, uint index, uint firstId, uint lastId, uint flags);

        [PreserveSig]
        int InvokeCommand(ref InvokeCommandInfo info);

        [PreserveSig]
        int GetCommandString(IntPtr id, uint type, IntPtr reserved, [MarshalAs(UnmanagedType.LPWStr)] StringBuilder name, uint maxLength);
    }

    /// <summary>A menu that fills in its submenus while it is open, such as "Send to".</summary>
    [ComImport, Guid("000214f4-0000-0000-c000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IContextMenu2
    {
        [PreserveSig]
        int QueryContextMenu(IntPtr menu, uint index, uint firstId, uint lastId, uint flags);

        [PreserveSig]
        int InvokeCommand(ref InvokeCommandInfo info);

        [PreserveSig]
        int GetCommandString(IntPtr id, uint type, IntPtr reserved, [MarshalAs(UnmanagedType.LPWStr)] StringBuilder name, uint maxLength);

        [PreserveSig]
        int HandleMenuMsg(uint message, IntPtr wParam, IntPtr lParam);
    }

    /// <summary>The same, for menus that also answer to the keyboard.</summary>
    [ComImport, Guid("bcfce0a0-ec17-11d0-8d10-00a0c90f2719"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IContextMenu3
    {
        [PreserveSig]
        int QueryContextMenu(IntPtr menu, uint index, uint firstId, uint lastId, uint flags);

        [PreserveSig]
        int InvokeCommand(ref InvokeCommandInfo info);

        [PreserveSig]
        int GetCommandString(IntPtr id, uint type, IntPtr reserved, [MarshalAs(UnmanagedType.LPWStr)] StringBuilder name, uint maxLength);

        [PreserveSig]
        int HandleMenuMsg(uint message, IntPtr wParam, IntPtr lParam);

        [PreserveSig]
        int HandleMenuMsg2(uint message, IntPtr wParam, IntPtr lParam, out IntPtr result);
    }

    /// <summary>CMINVOKECOMMANDINFOEX in the Windows documentation: which command to run, and where.</summary>
    [StructLayout(LayoutKind.Sequential)]
    struct InvokeCommandInfo
    {
        public const int FlagUnicode = 0x4000;
        public const int FlagPointInvoke = 0x20000000;

        public int Size;
        public int Flags;
        public IntPtr Window;
        public IntPtr Verb;
        public IntPtr Parameters;
        public IntPtr Directory;
        public int Show;
        public int HotKey;
        public IntPtr Icon;
        public IntPtr Title;
        public IntPtr VerbUnicode;
        public IntPtr ParametersUnicode;
        public IntPtr DirectoryUnicode;
        public IntPtr TitleUnicode;
        public int X;
        public int Y;
    }
}
