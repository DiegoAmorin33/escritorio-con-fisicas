using System.Globalization;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>Rules to choose the language of the texts.</summary>
    static class LanguageChoice
    {
        /// <summary>Saved value that means "the same language as Windows".</summary>
        public const string Automatic = "auto";

        public static readonly string[] Supported = { "es", "en", "pt", "fr", "de", "it" };

        /// <summary>Turns anything that is not a supported language into "auto".</summary>
        public static string Normalize(string language)
        {
            return Supported.Contains(language) ? language : Automatic;
        }

        /// <summary>The chosen language or, if it is "auto", the one of Windows. English if there is no translation for it.</summary>
        public static string Resolve(string chosen, CultureInfo windowsCulture)
        {
            if (chosen != Automatic)
            {
                return chosen;
            }
            var windowsLanguage = windowsCulture.TwoLetterISOLanguageName;
            return Supported.Contains(windowsLanguage) ? windowsLanguage : "en";
        }
    }
}
