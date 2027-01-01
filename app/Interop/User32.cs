using System;
using System.Runtime.InteropServices;
using System.Text;

namespace PhysicsDesktop
{
    /// <summary>Windows functions about windows, menus and the screen. Names and values are the ones in the Windows documentation.</summary>
    static class User32
    {
        // GetWindowLong
        public const int StyleIndex = -16;
        public const int ExStyleIndex = -20;
        public const int StyleVisible = 0x10000000;
        public const int ExStyleTopMost = 0x8;
        public const int ExStyleTransparent = 0x20;
        public const int ExStyleToolWindow = 0x80;
        public const int ExStyleNoActivate = 0x08000000;

        // ShowWindow
        public const int Hide = 0;
        public const int ShowWithoutActivating = 8;

        // GetWindow
        public const uint PreviousWindow = 3;

        // SetWindowPos
        public const uint NoSizeMoveOrActivate = 0x13;
        public const uint NoZOrder = 4;
        public static readonly IntPtr Bottom = (IntPtr)1;
        public static readonly IntPtr TopMost = (IntPtr)(-1);
        public static readonly IntPtr NotTopMost = (IntPtr)(-2);

        // GetLayeredWindowAttributes
        public const uint LayeredByAlpha = 2;

        // SetWinEventHook
        public const uint EventForeground = 0x3;
        public const uint EventMoveSizeEnd = 0x0B;
        public const uint EventMinimizeStart = 0x16;
        public const uint EventMinimizeEnd = 0x17;

        // Window messages
        public const int MessageWindowPosChanging = 0x46;
        public const int MessageDrawItem = 0x2B;
        public const int MessageMeasureItem = 0x2C;
        public const int MessageInitMenuPopup = 0x117;
        public const int MessageMenuChar = 0x120;

        // TrackPopupMenuEx
        public const uint MenuReturnsCommand = 0x100;
        public const uint MenuRightButton = 2;

        // SystemParametersInfo
        public const uint GetDesktopWallpaper = 0x73;

        public delegate void WinEventHandler(IntPtr hook, uint eventId, IntPtr window, int objectId, int childId, uint thread, uint time);

        [StructLayout(LayoutKind.Sequential)]
        public struct Rect
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct WindowPos
        {
            public IntPtr Window;
            public IntPtr InsertAfter;
            public int X;
            public int Y;
            public int Width;
            public int Height;
            public uint Flags;
        }

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string className, string windowName);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetClassName(IntPtr window, StringBuilder name, int maxLength);

        [DllImport("user32.dll")]
        public static extern IntPtr GetWindow(IntPtr window, uint relation);

        [DllImport("user32.dll")]
        public static extern int GetWindowLong(IntPtr window, int index);

        [DllImport("user32.dll")]
        public static extern bool GetWindowRect(IntPtr window, out Rect rect);

        [DllImport("user32.dll")]
        public static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);

        [DllImport("user32.dll")]
        public static extern bool GetLayeredWindowAttributes(IntPtr window, out uint colorKey, out byte alpha, out uint flags);

        [DllImport("user32.dll")]
        public static extern bool IsWindowVisible(IntPtr window);

        [DllImport("user32.dll")]
        public static extern bool IsIconic(IntPtr window);

        [DllImport("user32.dll")]
        public static extern bool ShowWindow(IntPtr window, int command);

        [DllImport("user32.dll")]
        public static extern bool SetWindowPos(IntPtr window, IntPtr insertAfter, int x, int y, int width, int height, uint flags);

        [DllImport("user32.dll")]
        public static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        public static extern bool SetForegroundWindow(IntPtr window);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int RegisterWindowMessage(string name);

        [DllImport("user32.dll")]
        public static extern IntPtr SetWinEventHook(uint firstEvent, uint lastEvent, IntPtr module, WinEventHandler handler, uint processId, uint threadId, uint flags);

        [DllImport("user32.dll")]
        public static extern bool UnhookWinEvent(IntPtr hook);

        [DllImport("user32.dll")]
        public static extern IntPtr CreatePopupMenu();

        [DllImport("user32.dll")]
        public static extern bool DestroyMenu(IntPtr menu);

        [DllImport("user32.dll")]
        public static extern int TrackPopupMenuEx(IntPtr menu, uint flags, int x, int y, IntPtr window, IntPtr exclude);

        [DllImport("user32.dll")]
        public static extern bool DestroyIcon(IntPtr icon);

        [DllImport("user32.dll")]
        public static extern IntPtr GetDC(IntPtr window);

        [DllImport("user32.dll")]
        public static extern int ReleaseDC(IntPtr window, IntPtr deviceContext);

        [DllImport("user32.dll")]
        public static extern int FillRect(IntPtr deviceContext, ref Rect rect, IntPtr brush);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern bool SystemParametersInfo(uint action, uint size, StringBuilder text, uint flags);

        /// <summary>The class name tells what kind of window it is, such as "Progman" for the Windows desktop.</summary>
        public static string ClassNameOf(IntPtr window)
        {
            var name = new StringBuilder(64);
            GetClassName(window, name, 64);
            return name.ToString();
        }
    }
}
