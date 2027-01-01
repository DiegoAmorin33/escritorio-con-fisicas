using System;
using System.IO;

namespace PhysicsDesktop
{
    /// <summary>.NET does not say whether a zip has a password, so this looks at the index that every zip has at its end.</summary>
    static class ZipEncryption
    {
        const uint EndRecordSignature = 0x06054b50;
        const int EndRecordSize = 22;
        const int LongestEndRecord = 65557; // With the longest possible comment
        const uint EntrySignature = 0x02014b50;
        const int EntryHeaderSize = 46;
        const int EncryptedFlag = 1;

        /// <summary>True if any of the files inside has a password. False too if the index cannot be understood.</summary>
        public static bool IsEncrypted(string zipPath)
        {
            using (var file = File.OpenRead(zipPath))
            using (var reader = new BinaryReader(file))
            {
                return FindIndex(file, reader, out int entryCount) && HasEncryptedEntry(file, reader, entryCount);
            }
        }

        /// <summary>Leaves the file at the beginning of the index. The end record is searched backwards.</summary>
        static bool FindIndex(FileStream file, BinaryReader reader, out int entryCount)
        {
            entryCount = 0;
            int tailSize = (int)Math.Min(file.Length, LongestEndRecord);
            file.Position = file.Length - tailSize;
            var tail = reader.ReadBytes(tailSize);
            int endRecord = tailSize - EndRecordSize;
            while (endRecord >= 0 && BitConverter.ToUInt32(tail, endRecord) != EndRecordSignature)
            {
                endRecord--;
            }
            if (endRecord < 0)
            {
                return false;
            }
            uint indexPosition = BitConverter.ToUInt32(tail, endRecord + 16);
            if (indexPosition == uint.MaxValue || indexPosition >= file.Length)
            {
                return false;
            }
            entryCount = BitConverter.ToUInt16(tail, endRecord + 10);
            file.Position = indexPosition;
            return true;
        }

        static bool HasEncryptedEntry(FileStream file, BinaryReader reader, int entryCount)
        {
            for (int i = 0; i < entryCount && file.Position + EntryHeaderSize <= file.Length; i++)
            {
                var header = reader.ReadBytes(EntryHeaderSize);
                if (BitConverter.ToUInt32(header, 0) != EntrySignature)
                {
                    return false;
                }
                if ((BitConverter.ToUInt16(header, 8) & EncryptedFlag) != 0)
                {
                    return true;
                }
                int nameLength = BitConverter.ToUInt16(header, 28);
                int extraLength = BitConverter.ToUInt16(header, 30);
                int commentLength = BitConverter.ToUInt16(header, 32);
                file.Position += nameLength + extraLength + commentLength;
            }
            return false;
        }
    }
}
