using System;
using System.Runtime.InteropServices;

namespace PhysicsDesktop
{
    /// <summary>Windows functions to draw and to read the pixels of an image.</summary>
    static class Gdi32
    {
        public const int BlackBrush = 4;
        public const uint PlainRgbColors = 0;

        [StructLayout(LayoutKind.Sequential)]
        public struct Bitmap
        {
            public int Type;
            public int Width;
            public int Height;
            public int WidthBytes;
            public ushort Planes;
            public ushort BitsPixel;
            public IntPtr Bits;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct BitmapInfo
        {
            /// <summary>Size of this header, without the Color field.</summary>
            public const int HeaderSize = 40;

            public int Size;
            public int Width;
            public int Height;
            public short Planes;
            public short BitCount;
            public int Compression;
            public int SizeImage;
            public int XPelsPerMeter;
            public int YPelsPerMeter;
            public int ColorsUsed;
            public int ColorsImportant;
            public int Color;
        }

        [DllImport("gdi32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetObject(IntPtr handle, int size, ref Bitmap bitmap);

        [DllImport("gdi32.dll")]
        public static extern int GetDIBits(IntPtr deviceContext, IntPtr bitmap, uint firstLine, uint lineCount, byte[] pixels, ref BitmapInfo info, uint usage);

        [DllImport("gdi32.dll")]
        public static extern bool DeleteObject(IntPtr handle);

        [DllImport("gdi32.dll")]
        public static extern IntPtr GetStockObject(int index);

        [DllImport("gdi32.dll")]
        public static extern IntPtr CreateRectRgn(int left, int top, int right, int bottom);
    }
}
