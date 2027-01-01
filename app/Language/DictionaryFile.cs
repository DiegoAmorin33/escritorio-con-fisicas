namespace PhysicsDesktop
{
    /// <summary>The page keeps each translation in a script of the form "self.TEXTOS = { … };".</summary>
    static class DictionaryFile
    {
        /// <summary>Leaves only the JSON object, without the assignment around it.</summary>
        public static string ExtractJson(string script)
        {
            return script.Substring(script.IndexOf('{')).TrimEnd().TrimEnd(';');
        }
    }
}
