using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Web.Script.Serialization;

namespace PhysicsDesktop
{
    /// <summary>
    /// Texts in the language of the user. The key of each text is its Spanish version,
    /// and the translations are the same files that the page uses, so there is only one copy of them.
    /// </summary>
    static class Translations
    {
        static Dictionary<string, string> dictionary;
        static string language;

        /// <summary>What the user chose: a language code or "auto".</summary>
        public static string ChosenLanguage
        {
            get
            {
                try
                {
                    return LanguageChoice.Normalize(UserSettings.Language);
                }
                catch (Exception)
                {
                    return LanguageChoice.Automatic;
                }
            }
            set
            {
                UserSettings.Language = LanguageChoice.Normalize(value);
                language = null;
            }
        }

        /// <summary>The language in use. It is loaded the first time it is needed.</summary>
        public static string Language
        {
            get
            {
                LoadIfNeeded();
                return language;
            }
        }

        /// <summary>For the format of numbers and dates.</summary>
        public static CultureInfo Culture
        {
            get { return CultureInfo.GetCultureInfo(Language == "es" ? "es-ES" : Language); }
        }

        /// <summary>
        /// Translates a text and fills in its {0}, {1}… The name is short because it is everywhere,
        /// and it is the same one the page uses. A text without translation stays in Spanish.
        /// </summary>
        public static string T(string spanish, params object[] values)
        {
            LoadIfNeeded();
            if (dictionary == null || !dictionary.TryGetValue(spanish, out var text))
            {
                text = spanish;
            }
            return values.Length == 0 ? text : string.Format(text, values);
        }

        static void LoadIfNeeded()
        {
            if (language == null)
            {
                Load(LanguageChoice.Resolve(ChosenLanguage, CultureInfo.CurrentUICulture));
            }
        }

        public static void Load(string newLanguage)
        {
            dictionary = null;
            language = newLanguage;
            if (newLanguage == "es")
            {
                return;
            }
            try
            {
                dictionary = ReadDictionary(newLanguage);
            }
            catch (Exception)
            {
                language = "es";
            }
        }

        static Dictionary<string, string> ReadDictionary(string language)
        {
            using (var stream = typeof(Translations).Assembly.GetManifestResourceStream("pieza/web/idioma-" + language + ".js"))
            using (var reader = new StreamReader(stream))
            {
                var json = DictionaryFile.ExtractJson(reader.ReadToEnd());
                return new JavaScriptSerializer { MaxJsonLength = 8000000 }.Deserialize<Dictionary<string, string>>(json);
            }
        }
    }
}
