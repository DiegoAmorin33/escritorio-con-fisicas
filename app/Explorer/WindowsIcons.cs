using System;

namespace PhysicsDesktop
{
    /// <summary>
    /// The real desktop icons. The list is only hidden or shown, like the "Show desktop icons" option of Windows:
    /// the files are never touched.
    /// </summary>
    static class WindowsIcons
    {
        public static bool AreVisible
        {
            get
            {
                var list = FindList();
                return list != IntPtr.Zero && (User32.GetWindowLong(list, User32.StyleIndex) & User32.StyleVisible) != 0;
            }
        }

        public static void Show(bool visible)
        {
            var list = FindList();
            if (list != IntPtr.Zero)
            {
                User32.ShowWindow(list, visible ? User32.ShowWithoutActivating : User32.Hide);
            }
        }

        /// <summary>The icons are a list inside "Progman" or, if there is an animated wallpaper, inside one of the "WorkerW" windows.</summary>
        static IntPtr FindList()
        {
            var view = FindView(User32.FindWindowEx(IntPtr.Zero, IntPtr.Zero, "Progman", null));
            var worker = IntPtr.Zero;
            while (view == IntPtr.Zero)
            {
                worker = User32.FindWindowEx(IntPtr.Zero, worker, "WorkerW", null);
                if (worker == IntPtr.Zero)
                {
                    return IntPtr.Zero;
                }
                view = FindView(worker);
            }
            return User32.FindWindowEx(view, IntPtr.Zero, "SysListView32", null);
        }

        static IntPtr FindView(IntPtr parent)
        {
            return User32.FindWindowEx(parent, IntPtr.Zero, "SHELLDLL_DefView", null);
        }
    }
}
