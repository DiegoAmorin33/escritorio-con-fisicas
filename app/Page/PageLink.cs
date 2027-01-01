using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace PhysicsDesktop
{
    /// <summary>
    /// The connection with the page, shared by everything that has to tell it something.
    /// Except for RunOnWindow, it must be used from the thread of the window.
    /// </summary>
    sealed class PageLink
    {
        readonly Control window;
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };

        public PageLink(Control window)
        {
            this.window = window;
        }

        /// <summary>Null until the browser has started.</summary>
        public CoreWebView2 Browser { get; set; }

        /// <summary>The page has loaded and is showing the desktop.</summary>
        public bool IsReady { get; private set; }

        public DateTime ReadySince { get; private set; }

        /// <summary>The program is closing: nothing more is sent.</summary>
        public bool IsClosing { get; set; }

        public void MarkReady()
        {
            IsReady = true;
            ReadySince = DateTime.UtcNow;
        }

        public void MarkLoading()
        {
            IsReady = false;
        }

        public PageMessage Read(string text)
        {
            return new PageMessage(json.Deserialize<Dictionary<string, object>>(text));
        }

        public string Serialize(object message)
        {
            return json.Serialize(message);
        }

        /// <summary>Sends a message. Its field "t" is the type, and the others depend on it.</summary>
        public void Send(object message)
        {
            if (!IsClosing && Browser != null)
            {
                Browser.PostWebMessageAsString(Serialize(message));
            }
        }

        /// <summary>The same, for a message that is already serialized.</summary>
        public void SendSerialized(string message)
        {
            if (!IsClosing && Browser != null)
            {
                Browser.PostWebMessageAsString(message);
            }
        }

        /// <summary>Shows a short text for a few seconds.</summary>
        public void ShowNotice(string text)
        {
            Send(new { t = "toast", text });
        }

        /// <summary>Runs something later, in the thread of the window. It can be called from any thread.</summary>
        public void RunOnWindow(Action action)
        {
            window.BeginInvoke(action);
        }

        /// <summary>Asks the page to save itself, and waits a moment for it.</summary>
        public async Task Save()
        {
            try
            {
                if (IsReady)
                {
                    await Task.WhenAny(Browser.ExecuteScriptAsync("self.__demo && __demo.save()"), Task.Delay(1500));
                }
            }
            catch (Exception)
            {
                // The page saves itself every two seconds anyway
            }
        }
    }
}
