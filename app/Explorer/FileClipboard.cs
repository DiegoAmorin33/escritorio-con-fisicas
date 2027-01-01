using System.Collections.Specialized;
using System.IO;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>Copies or cuts files as Explorer does, so they can then be pasted anywhere.</summary>
    static class FileClipboard
    {
        const byte DropEffectMove = 2;
        const byte DropEffectCopyOrLink = 5;

        public static void Put(string path, bool cut)
        {
            var data = new DataObject();
            data.SetFileDropList(new StringCollection { path });
            var effect = cut ? DropEffectMove : DropEffectCopyOrLink;
            data.SetData("Preferred DropEffect", new MemoryStream(new byte[] { effect, 0, 0, 0 }));
            Clipboard.SetDataObject(data, true);
        }
    }
}
