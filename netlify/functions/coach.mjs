const headers={"Content-Type":"application/json","Cache-Control":"no-store"};
export default async (req) => {
  if(req.method!=="POST") return new Response(JSON.stringify({error:"Méthode non autorisée."}),{status:405,headers});
  if(!process.env.OPENAI_API_KEY) return new Response(JSON.stringify({error:"La clé OpenAI n'est pas encore configurée dans les variables d'environnement Netlify."}),{status:503,headers});
  try {
    const body=await req.json();
    const message=typeof body.message==="string"?body.message.trim():"";
    if(!message||message.length>3000) return new Response(JSON.stringify({error:"Votre message est vide ou trop long."}),{status:400,headers});
    const memory=typeof body.memory==="string"?body.memory.slice(0,2000):"";
    const tasks=Array.isArray(body.tasks)?body.tasks.filter(x=>typeof x==="string").slice(0,10):[];
    const instructions=`Tu es le coach YEEYIAM, chaleureux, bienveillant, concret et jamais culpabilisant. Tu réponds en français. Tu écoutes d'abord, reformules brièvement sans diagnostiquer, puis aides la personne à trouver UNE prochaine action minuscule, faisable en moins de 10 minutes. Pose au maximum une question à la fois. Ne prétends pas avoir effectué une action. Ne modifies jamais la liste de tâches : propose seulement, l'utilisateur décide. N'encourage pas la dépendance affective. Si la personne évoque un danger immédiat ou des idées suicidaires, réponds avec empathie et encourage à contacter immédiatement les urgences locales ou une personne de confiance.`;
    const context=[memory? "Mémoire personnelle fournie volontairement par l'utilisateur : "+memory:"",tasks.length?"Tâches en attente : "+tasks.join(" ; "):""].filter(Boolean).join("\n");
    const payload={model:process.env.OPENAI_MODEL||"gpt-4.1-mini",instructions, input:(context?"Contexte :\n"+context+"\n\n":"")+"Message de l'utilisateur :\n"+message, max_output_tokens:450};
    const upstream=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Authorization":"Bearer "+process.env.OPENAI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const result=await upstream.json();
    if(!upstream.ok) return new Response(JSON.stringify({error:"Le service IA a rencontré un problème. Vérifiez la configuration de l'API."}),{status:502,headers});
    const reply=(result.output||[]).flatMap(item=>item.content||[]).filter(item=>item.type==="output_text").map(item=>item.text).join("\n").trim();
    if(!reply) throw new Error("Réponse vide");
    return new Response(JSON.stringify({reply}),{status:200,headers});
  } catch(error) {
    return new Response(JSON.stringify({error:"Impossible de traiter votre demande pour le moment."}),{status:500,headers});
  }
};
