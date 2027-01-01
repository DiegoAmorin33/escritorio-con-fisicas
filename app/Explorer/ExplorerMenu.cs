using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>The right-click menu of Windows, the same one that Explorer shows in "Show more options".</summary>
    static class ExplorerMenu
    {
        public const string RenameVerb = "rename";

        // QueryContextMenu
        const uint AllowRename = 0x10;
        const uint ExtendedVerbs = 0x100;
        const uint FirstCommandId = 1;
        const uint LastCommandId = 0x7FFF;

        const uint GetVerbUnicode = 4;
        const int ShowNormal = 1;
        const int CancelledByUser = unchecked((int)0x800704C7);
        const int Aborted = unchecked((int)0x80004004);

        static readonly Guid ItemUiHandler = new Guid("3981e225-f559-11d3-8e3a-00c04f6837d5");
        static readonly Guid FolderHandler = new Guid("3981e224-f559-11d3-8e3a-00c04f6837d5");

        // The menu that is open now, to pass it the messages it needs
        static IContextMenu2 openMenu2;
        static IContextMenu3 openMenu3;

        /// <summary>Passes window messages to the open menu, which needs them to fill in and draw its submenus. True if it handled this one.</summary>
        public static bool HandleMessage(ref Message message)
        {
            if ((openMenu2 == null && openMenu3 == null) || !IsMenuMessage(message.Msg))
            {
                return false;
            }
            try
            {
                return SendToOpenMenu(ref message);
            }
            catch (Exception)
            {
                return false; // An installed program failed when drawing its own part
            }
        }

        /// <summary>Shows the menu and runs the chosen command. Returns "rename" if that was the choice, because the caller has to do it.</summary>
        /// <param name="isBackground">True for the menu of the background of a folder, false for the one of a file.</param>
        /// <param name="showsAll">Also the options that Windows only shows with the Shift key pressed.</param>
        public static string Show(IntPtr window, string path, bool isBackground, Point location, bool showsAll)
        {
            using (var menu = new LoadedMenu(window, path, isBackground, showsAll))
            {
                int chosenId = LetUserChoose(menu, window, location);
                if (chosenId <= 0)
                {
                    return null;
                }
                var command = (IntPtr)(chosenId - 1);
                if (VerbOf(menu.ContextMenu, command) == RenameVerb)
                {
                    return RenameVerb;
                }
                Invoke(menu.ContextMenu, window, command, command, location);
                return null;
            }
        }

        /// <summary>Runs one command by its name, such as "delete", without showing the menu.</summary>
        public static void RunVerb(IntPtr window, string path, bool isBackground, string verb, Point location, bool showsAll)
        {
            using (var menu = new LoadedMenu(window, path, isBackground, showsAll))
            {
                IntPtr ansiVerb = IntPtr.Zero;
                IntPtr unicodeVerb = IntPtr.Zero;
                try
                {
                    ansiVerb = Marshal.StringToHGlobalAnsi(verb);
                    unicodeVerb = Marshal.StringToHGlobalUni(verb);
                    Invoke(menu.ContextMenu, window, ansiVerb, unicodeVerb, location);
                }
                finally
                {
                    Marshal.FreeHGlobal(ansiVerb);
                    Marshal.FreeHGlobal(unicodeVerb);
                }
            }
        }

        static bool IsMenuMessage(int message)
        {
            return message == User32.MessageInitMenuPopup
                || message == User32.MessageDrawItem
                || message == User32.MessageMeasureItem
                || message == User32.MessageMenuChar;
        }

        static bool SendToOpenMenu(ref Message message)
        {
            IntPtr result = IntPtr.Zero;
            int error = openMenu3 != null
                ? openMenu3.HandleMenuMsg2((uint)message.Msg, message.WParam, message.LParam, out result)
                : openMenu2.HandleMenuMsg((uint)message.Msg, message.WParam, message.LParam);
            if (error != 0)
            {
                return false;
            }
            switch (message.Msg)
            {
                case User32.MessageMenuChar:
                    message.Result = result;
                    break;
                case User32.MessageInitMenuPopup:
                    message.Result = IntPtr.Zero;
                    break;
                default:
                    message.Result = (IntPtr)1;
                    break;
            }
            return true;
        }

        static int LetUserChoose(LoadedMenu menu, IntPtr window, Point location)
        {
            openMenu3 = menu.ContextMenu as IContextMenu3;
            openMenu2 = menu.ContextMenu as IContextMenu2;
            User32.SetForegroundWindow(window);
            try
            {
                return User32.TrackPopupMenuEx(menu.Handle, User32.MenuReturnsCommand | User32.MenuRightButton, location.X, location.Y, window, IntPtr.Zero);
            }
            finally
            {
                openMenu3 = null;
                openMenu2 = null;
            }
        }

        /// <summary>The verb can be a pointer to its name or, as Windows allows, the number of the command.</summary>
        static void Invoke(IContextMenu menu, IntPtr window, IntPtr verb, IntPtr unicodeVerb, Point location)
        {
            var info = new InvokeCommandInfo
            {
                Size = Marshal.SizeOf(typeof(InvokeCommandInfo)),
                Flags = InvokeCommandInfo.FlagUnicode | InvokeCommandInfo.FlagPointInvoke,
                Window = window,
                Verb = verb,
                VerbUnicode = unicodeVerb,
                Show = ShowNormal,
                X = location.X,
                Y = location.Y
            };
            int result = menu.InvokeCommand(ref info);
            if (result < 0 && result != CancelledByUser && result != Aborted)
            {
                Marshal.ThrowExceptionForHR(result);
            }
        }

        static string VerbOf(IContextMenu menu, IntPtr command)
        {
            var name = new StringBuilder(260);
            try
            {
                return menu.GetCommandString(command, GetVerbUnicode, IntPtr.Zero, name, 260) == 0 ? name.ToString().ToLowerInvariant() : "";
            }
            catch (Exception)
            {
                return "";
            }
        }

        /// <summary>A menu already filled in by Windows. Disposing it frees everything it needed.</summary>
        sealed class LoadedMenu : IDisposable
        {
            object shellItem;
            object menuObject;

            public LoadedMenu(IntPtr window, string path, bool isBackground, bool showsAll)
            {
                try
                {
                    menuObject = RequestMenu(window, path, isBackground);
                    Handle = User32.CreatePopupMenu();
                    uint flags = (isBackground ? 0 : AllowRename) | (showsAll ? ExtendedVerbs : 0);
                    int result = ContextMenu.QueryContextMenu(Handle, 0, FirstCommandId, LastCommandId, flags);
                    if (result < 0)
                    {
                        Marshal.ThrowExceptionForHR(result);
                    }
                }
                catch (Exception)
                {
                    Dispose();
                    throw;
                }
            }

            public IntPtr Handle { get; private set; }

            public IContextMenu ContextMenu
            {
                get { return (IContextMenu)menuObject; }
            }

            public void Dispose()
            {
                if (Handle != IntPtr.Zero)
                {
                    User32.DestroyMenu(Handle);
                }
                if (menuObject != null)
                {
                    Marshal.ReleaseComObject(menuObject);
                }
                if (shellItem != null)
                {
                    Marshal.ReleaseComObject(shellItem);
                }
            }

            object RequestMenu(IntPtr window, string path, bool isBackground)
            {
                var itemId = typeof(IShellItem).GUID;
                var menuId = typeof(IContextMenu).GUID;
                Marshal.ThrowExceptionForHR(Shell32.SHCreateItemFromParsingName(path, IntPtr.Zero, ref itemId, out shellItem));
                if (!isBackground)
                {
                    return Bind(ItemUiHandler, menuId);
                }
                var folder = Bind(FolderHandler, typeof(IShellFolder).GUID);
                try
                {
                    Marshal.ThrowExceptionForHR(((IShellFolder)folder).CreateViewObject(window, ref menuId, out object menu));
                    return menu;
                }
                finally
                {
                    Marshal.ReleaseComObject(folder);
                }
            }

            object Bind(Guid handlerId, Guid interfaceId)
            {
                Marshal.ThrowExceptionForHR(((IShellItem)shellItem).BindToHandler(IntPtr.Zero, ref handlerId, ref interfaceId, out object handler));
                return handler;
            }
        }
    }
}
