using System;
using System.Collections.Generic;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>Notices when another window becomes active, moves, is minimized or comes back.</summary>
    sealed class WindowChangeWatcher
    {
        static readonly uint[] WatchedEvents =
        {
            User32.EventForeground, User32.EventMoveSizeEnd, User32.EventMinimizeStart, User32.EventMinimizeEnd
        };

        readonly PageLink page;
        readonly List<IntPtr> hooks = new List<IntPtr>();

        /// <summary>Kept in a field because Windows holds on to it: otherwise the garbage collector would delete it.</summary>
        readonly User32.WinEventHandler handler;

        /// <summary>Groups several changes in a row into one notice.</summary>
        readonly Timer delay = new Timer { Interval = 150 };

        public WindowChangeWatcher(PageLink page, Action onChange)
        {
            this.page = page;
            handler = OnWindowEvent;
            delay.Tick += (s, e) =>
            {
                delay.Stop();
                onChange();
            };
        }

        public void Start()
        {
            foreach (var eventId in WatchedEvents)
            {
                hooks.Add(User32.SetWinEventHook(eventId, eventId, IntPtr.Zero, handler, 0, 0, 0));
            }
        }

        public void Stop()
        {
            foreach (var hook in hooks)
            {
                if (hook != IntPtr.Zero)
                {
                    User32.UnhookWinEvent(hook);
                }
            }
        }

        void OnWindowEvent(IntPtr hook, uint eventId, IntPtr window, int objectId, int childId, uint thread, uint time)
        {
            if (!page.IsClosing)
            {
                delay.Stop();
                delay.Start();
            }
        }
    }
}
