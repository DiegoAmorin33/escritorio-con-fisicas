using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>A message from the page: a type and some fields. Names are in Spanish because the page and this program agreed on them that way.</summary>
    sealed class PageMessage
    {
        readonly Dictionary<string, object> fields;

        public PageMessage(Dictionary<string, object> fields)
        {
            this.fields = fields;
        }

        public string Type
        {
            get { return Text("t"); }
        }

        public bool Has(string name)
        {
            return fields.ContainsKey(name);
        }

        /// <summary>The field as it came.</summary>
        public object Value(string name)
        {
            return fields[name];
        }

        /// <summary>Null if the field is not a text. It throws if the field is missing, because the page always sends it.</summary>
        public string Text(string name)
        {
            return fields[name] as string;
        }

        /// <summary>Null also if the field is missing.</summary>
        public string OptionalText(string name)
        {
            return Has(name) ? Text(name) : null;
        }

        public int Number(string name)
        {
            return Convert.ToInt32(fields[name]);
        }

        public bool Flag(string name)
        {
            return fields[name] is bool flag && flag;
        }

        public IEnumerable<string> Texts(string name)
        {
            return ((IEnumerable)fields[name]).OfType<string>();
        }

        /// <summary>Empty if the field is missing or is not a list.</summary>
        public IEnumerable<string> OptionalTexts(string name)
        {
            return Has(name) && fields[name] is IEnumerable ? Texts(name) : Enumerable.Empty<string>();
        }
    }
}
