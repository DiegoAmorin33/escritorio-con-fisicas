using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>
    /// Keeps our window behind all the others. The exception is Windows+D, which brings the normal desktop in front of everything:
    /// then our window goes up with it, to keep covering it.
    /// </summary>
    sealed class WindowOrder
    {
        readonly Form window;
        readonly PageLink page;

        public WindowOrder(Form window, PageLink page)
        {
            this.window = window;
            this.page = page;
        }

        /// <summary>True while our window covers the normal desktop after Windows+D.</summary>
        public bool IsInFront { get; private set; }

        /// <summary>The windows that are above the given one, from the nearest to the farthest.</summary>
        public static IEnumerable<IntPtr> WindowsAbove(IntPtr window)
        {
            var current = User32.GetWindow(window, User32.PreviousWindow);
            while (current != IntPtr.Zero)
            {
                yield return current;
                current = User32.GetWindow(current, User32.PreviousWindow);
            }
        }

        /// <summary>The window is going to be hidden: it will come back behind the others.</summary>
        public void Reset()
        {
            IsInFront = false;
        }

        public void Update()
        {
            if (!window.IsHandleCreated || !window.Visible)
            {
                return;
            }
            IsInFront = ShouldBeInFront(User32.GetForegroundWindow());
            Place(IsInFront ? User32.TopMost : User32.NotTopMost);
            if (!IsInFront)
            {
                Place(User32.Bottom);
            }
        }

        /// <summary>Without this, clicking on our window would bring it in front of the others.</summary>
        public void StayBehindOnClick(ref Message message)
        {
            if (message.Msg != User32.MessageWindowPosChanging || IsInFront || page.IsClosing)
            {
                return;
            }
            var position = (User32.WindowPos)Marshal.PtrToStructure(message.LParam, typeof(User32.WindowPos));
            bool changesOrder = (position.Flags & User32.NoZOrder) == 0;
            if (changesOrder && position.InsertAfter != User32.NotTopMost)
            {
                position.InsertAfter = User32.Bottom;
                Marshal.StructureToPtr(position, message.LParam, false);
            }
        }

        bool ShouldBeInFront(IntPtr activeWindow)
        {
            bool isOurs = activeWindow == window.Handle;
            bool isDesktopActive = IsWindowsDesktop(activeWindow);
            if (isDesktopActive && !isOurs && IsCoveredByWindowsDesktop())
            {
                return true;
            }
            var activeClass = User32.ClassNameOf(activeWindow);
            bool isAnotherProgram = !isOurs && !isDesktopActive && activeClass != "Shell_TrayWnd" && activeClass != "";
            return IsInFront && !isAnotherProgram;
        }

        bool IsCoveredByWindowsDesktop()
        {
            return WindowsAbove(window.Handle).Any(other => IsWindowsDesktop(other) && User32.IsWindowVisible(other));
        }

        void Place(IntPtr insertAfter)
        {
            User32.SetWindowPos(window.Handle, insertAfter, 0, 0, 0, 0, User32.NoSizeMoveOrActivate);
        }

        /// <summary>There can be several windows of these classes, but only the real desktop holds the icons.</summary>
        static bool IsWindowsDesktop(IntPtr other)
        {
            var className = User32.ClassNameOf(other);
            return (className == "WorkerW" || className == "Progman")
                && User32.FindWindowEx(other, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero;
        }
    }
}
