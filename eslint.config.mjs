import globals from 'globals';
export default [{files:['**/*.js'],languageOptions:{ecmaVersion:2024,sourceType:'module',globals:{...globals.browser,Matter:'readonly',Formas:'readonly'}},rules:{'no-undef':2,"no-unused-vars":[1,{ignoreRestSiblings:true}],'no-shadow':0,'no-unused-expressions':1,'no-dupe-keys':2,'no-redeclare':[2,{builtinGlobals:false}],'no-const-assign':2,'no-import-assign':2}}];
