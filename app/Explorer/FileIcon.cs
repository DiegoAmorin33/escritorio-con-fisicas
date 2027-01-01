using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace PhysicsDesktop
{
    /// <summary>Reads the icon or thumbnail that Windows shows for a file.</summary>
    static class FileIcon
    {
        const int IconOrThumbnail = 0;
        const int IconOnly = 4;
        const int SmallestUsefulWidth = 16;

        /// <summary>The icon as a PNG that the page can use directly. Empty if there is none.</summary>
        public static string ReadAsDataUrl(string path, int size)
        {
            try
            {
                using (var image = ReadImage(path, size) ?? ReadClassicIcon(path))
                {
                    return image == null ? "" : ToPngDataUrl(image);
                }
            }
            catch (Exception)
            {
                return "";
            }
        }

        /// <summary>Whether the user chose an icon for this folder.</summary>
        public static bool IsCustomized(string folder)
        {
            var path = Path.Combine(folder, DesktopIni.FileName);
            try
            {
                return File.Exists(path) && !ShellFile.IsOnlyInCloud(path) && DesktopIni.HasIcon(File.ReadAllLines(path, Encoding.Default));
            }
            catch (Exception)
            {
                return false; // No permission: treated as a normal folder
            }
        }

        static string ToPngDataUrl(Bitmap image)
        {
            using (var stream = new MemoryStream())
            {
                image.Save(stream, ImageFormat.Png);
                return "data:image/png;base64," + Convert.ToBase64String(stream.ToArray());
            }
        }

        static Bitmap ReadImage(string path, int size)
        {
            var interfaceId = typeof(IShellItemImageFactory).GUID;
            if (Shell32.SHCreateItemFromParsingName(path, IntPtr.Zero, ref interfaceId, out IShellItemImageFactory factory) != 0 || factory == null)
            {
                return null;
            }
            IntPtr handle = IntPtr.Zero;
            try
            {
                int flags = NeedsIconOnly(path) ? IconOnly : IconOrThumbnail;
                if (factory.GetImage(new ImageSize { Width = size, Height = size }, flags, out handle) != 0 || handle == IntPtr.Zero)
                {
                    return null;
                }
                var image = CopyWithTransparency(handle);
                if (image != null && image.Width < SmallestUsefulWidth)
                {
                    image.Dispose();
                    return null; // An empty answer: the classic icon is used instead
                }
                return image;
            }
            finally
            {
                if (handle != IntPtr.Zero)
                {
                    Gdi32.DeleteObject(handle);
                }
                Marshal.ReleaseComObject(factory);
            }
        }

        /// <summary>No thumbnail for cloud files, so as not to download them, nor for folders with an icon of their own.</summary>
        static bool NeedsIconOnly(string path)
        {
            return ShellFile.IsOnlyInCloud(path) || (Directory.Exists(path) && IsCustomized(path));
        }

        /// <summary>Copies the pixels by hand, because Image.FromHbitmap loses the transparency.</summary>
        static Bitmap CopyWithTransparency(IntPtr handle)
        {
            var source = new Gdi32.Bitmap();
            if (Gdi32.GetObject(handle, Marshal.SizeOf(source), ref source) == 0)
            {
                return null;
            }
            int width = source.Width;
            int height = Math.Abs(source.Height);
            var pixels = ReadPixels(handle, width, height);
            if (pixels == null)
            {
                return null;
            }
            MakeOpaqueIfInvisible(pixels);
            return CreateBitmap(pixels, width, height);
        }

        /// <summary>Four bytes for each pixel: blue, green, red and opacity.</summary>
        static byte[] ReadPixels(IntPtr handle, int width, int height)
        {
            var info = new Gdi32.BitmapInfo
            {
                Size = Gdi32.BitmapInfo.HeaderSize,
                Width = width,
                Height = -height, // Negative: rows from top to bottom
                Planes = 1,
                BitCount = 32
            };
            var pixels = new byte[width * height * 4];
            var deviceContext = User32.GetDC(IntPtr.Zero);
            try
            {
                return Gdi32.GetDIBits(deviceContext, handle, 0, (uint)height, pixels, ref info, Gdi32.PlainRgbColors) == 0 ? null : pixels;
            }
            finally
            {
                User32.ReleaseDC(IntPtr.Zero, deviceContext);
            }
        }

        /// <summary>Old icons leave all the opacity at zero: then the image has none, and it is all visible.</summary>
        static void MakeOpaqueIfInvisible(byte[] pixels)
        {
            for (int i = 3; i < pixels.Length; i += 4)
            {
                if (pixels[i] != 0)
                {
                    return;
                }
            }
            for (int i = 3; i < pixels.Length; i += 4)
            {
                pixels[i] = 255;
            }
        }

        static Bitmap CreateBitmap(byte[] pixels, int width, int height)
        {
            var bitmap = new Bitmap(width, height, PixelFormat.Format32bppPArgb);
            var data = bitmap.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb);
            for (int y = 0; y < height; y++)
            {
                Marshal.Copy(pixels, y * width * 4, IntPtr.Add(data.Scan0, y * data.Stride), width * 4);
            }
            bitmap.UnlockBits(data);
            return bitmap;
        }

        static Bitmap ReadClassicIcon(string path)
        {
            var info = new Shell32.FileInfo();
            if (Shell32.SHGetFileInfo(path, 0, ref info, (uint)Marshal.SizeOf(info), Shell32.InfoIcon) == IntPtr.Zero || info.Icon == IntPtr.Zero)
            {
                return null;
            }
            try
            {
                using (var icon = Icon.FromHandle(info.Icon))
                {
                    return icon.ToBitmap();
                }
            }
            finally
            {
                User32.DestroyIcon(info.Icon);
            }
        }
    }
}
