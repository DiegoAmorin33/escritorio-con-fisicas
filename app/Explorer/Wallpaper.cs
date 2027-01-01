using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Text;

namespace PhysicsDesktop
{
    /// <summary>The current wallpaper of Windows.</summary>
    static class Wallpaper
    {
        const int MaxPathLength = 520;
        const long JpegQuality = 92;

        /// <summary>The wallpaper as a JPEG that covers the screen without being larger. Empty if it is a plain colour.</summary>
        public static string ReadAsDataUrl(Size screenSize)
        {
            var currentPath = new StringBuilder(MaxPathLength);
            User32.SystemParametersInfo(User32.GetDesktopWallpaper, MaxPathLength, currentPath, 0);
            if (currentPath.Length == 0)
            {
                return "";
            }
            // Windows keeps a copy already converted, which can be read even if the original is in a rare format
            var convertedCopy = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Microsoft\Windows\Themes\TranscodedWallpaper");
            foreach (var path in new[] { convertedCopy, currentPath.ToString() })
            {
                try
                {
                    if (File.Exists(path))
                    {
                        return ToJpegDataUrl(path, screenSize);
                    }
                }
                catch (Exception)
                {
                    // A format that cannot be read: the next one is tried
                }
            }
            return "";
        }

        static string ToJpegDataUrl(string path, Size screenSize)
        {
            using (var content = new MemoryStream(File.ReadAllBytes(path)))
            using (var image = Image.FromStream(content))
            using (var resized = Resize(image, screenSize))
            using (var jpeg = new MemoryStream())
            using (var options = new EncoderParameters(1))
            {
                options.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, JpegQuality);
                var encoder = Array.Find(ImageCodecInfo.GetImageEncoders(), c => c.MimeType == "image/jpeg");
                resized.Save(jpeg, encoder, options);
                return "data:image/jpeg;base64," + Convert.ToBase64String(jpeg.ToArray());
            }
        }

        /// <summary>Only makes it smaller, never larger.</summary>
        static Bitmap Resize(Image image, Size screenSize)
        {
            double scaleToCover = Math.Max((double)screenSize.Width / image.Width, (double)screenSize.Height / image.Height);
            double scale = Math.Min(1, scaleToCover);
            var resized = new Bitmap(
                Math.Max(1, (int)(image.Width * scale)), Math.Max(1, (int)(image.Height * scale)), PixelFormat.Format24bppRgb);
            using (var graphics = Graphics.FromImage(resized))
            {
                graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
                graphics.DrawImage(image, 0, 0, resized.Width, resized.Height);
            }
            return resized;
        }
    }
}
