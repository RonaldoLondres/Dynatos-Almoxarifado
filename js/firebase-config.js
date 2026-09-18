const firebaseConfig = {
    apiKey: "AIzaSyCfAON79PFdxYL3wKKxKocJ5ZjlqR8U8Jc",
    authDomain: "almoxarifado-metrodata.firebaseapp.com",
    projectId: "almoxarifado-metrodata",
    storageBucket: "almoxarifado-metrodata.firebasestorage.app",
    messagingSenderId: "1030621964701",
    appId: "1:1030621964701:web:252d1077d06b5d43d22774"
  };
  let dbFirestore = null;
  try{
    firebase.initializeApp(firebaseConfig);
    dbFirestore = firebase.firestore();
  }catch(e){
    console.error("Firebase não pôde ser iniciado — o sistema vai funcionar salvando só neste navegador.", e);
  }
