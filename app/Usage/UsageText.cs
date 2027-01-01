using System;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Writes the usage statistics for the overlay and for the icon next to the clock.</summary>
    static class UsageText
    {
        const int MaxTooltipLength = 63; // Limit of Windows
        const int BytesPerMb = 1048576;

        /// <summary>Text of the overlay: usage now and, below, during the pause.</summary>
        public static string ForOverlay(UsageStatistics usage)
        {
            var now = T("Procesador {0} %  ·  Memoria {1} MB", Number(usage.Cpu), usage.MemoryBytes / BytesPerMb);
            return now + OnNewLine(Pause(usage, "En pausa {0}: {1} % de media", "Última pausa {0}: {1} % de media"));
        }

        /// <summary>Shorter version, for the tooltip.</summary>
        public static string ForTooltip(UsageStatistics usage)
        {
            var now = T("Escritorio: {0} % CPU, {1} MB", Number(usage.Cpu), usage.MemoryBytes / BytesPerMb);
            var text = now + OnNewLine(Pause(usage, "En pausa {0}: {1} %", "Última pausa {0}: {1} %"));
            return text.Length > MaxTooltipLength ? text.Substring(0, MaxTooltipLength) : text;
        }

        static string Pause(UsageStatistics usage, string currentKey, string lastKey)
        {
            if (usage.PauseLength.TotalSeconds < 1)
            {
                return "";
            }
            return T(usage.IsPaused ? currentKey : lastKey, Duration(usage.PauseLength), Number(usage.PauseCpu));
        }

        static string OnNewLine(string text)
        {
            return text == "" ? "" : "\n" + text;
        }

        static string Number(double value)
        {
            return value.ToString("0.0", Culture);
        }

        static string Duration(TimeSpan time)
        {
            if (time.TotalMinutes < 1)
            {
                return (int)time.TotalSeconds + " s";
            }
            if (time.TotalHours < 1)
            {
                return (int)time.TotalMinutes + " min";
            }
            return (int)time.TotalHours + " h " + time.Minutes + " min";
        }
    }
}
