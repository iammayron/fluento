/** Terms of use and privacy policy. pt-BR is the reference text; en is a translation. */
export type LegalDoc = { title: string; updated: string; intro: string; sections: { h: string; p: string[] }[] };

// TODO: replace with the real contact address before publishing.
export const CONTACT_EMAIL = "contato@fluento.app";

export const privacy: Record<"pt" | "en", LegalDoc> = {
  pt: {
    title: "Política de privacidade",
    updated: "Atualizada em 30 de novembro de 2026",
    intro:
      "Esta política explica, em linguagem simples, quais dados o Fluento coleta, por que coleta, com quem compartilha e como você apaga tudo. O Fluento é um app para praticar inglês falando com professores de inteligência artificial.",
    sections: [
      {
        h: "Dados que recebemos do Google",
        p: [
          "Você entra no Fluento com sua conta Google. Recebemos do Google apenas seu nome, seu e-mail e sua foto de perfil.",
          "Usamos esses dados para criar e identificar sua conta, mostrar seu nome e foto dentro do app e entrar em contato sobre a sua conta, quando necessário. Não acessamos seus e-mails, contatos, arquivos, agenda nem qualquer outro dado da sua conta Google.",
          "O uso das informações recebidas das APIs do Google segue a Política de Dados do Usuário dos Serviços de API do Google, incluindo os requisitos de Uso Limitado.",
        ],
      },
      {
        h: "Gravações de voz e transcrições",
        p: [
          "Quando você fala no app, guardamos a gravação da sua voz e a transcrição do que você disse no nosso banco de dados e no nosso armazenamento de arquivos. Assim você pode rever conversas antigas, ouvir suas gravações de novo e acompanhar sua evolução.",
          "Para analisar sua fala, enviamos a gravação e o contexto da conversa ao Google Gemini, um serviço de inteligência artificial do Google. O Gemini transcreve o áudio e avalia gramática, vocabulário e pronúncia. O Google trata esses dados conforme os termos da API Gemini.",
        ],
      },
      {
        h: "O que roda no nosso próprio servidor",
        p: [
          "A voz dos professores é gerada pelo Kokoro, e o alinhamento de cada palavra com o áudio é feito pelo Whisper. Os dois rodam no nosso servidor: para essas tarefas, seus dados não são enviados a terceiros.",
        ],
      },
      {
        h: "Outros dados da sua conta",
        p: [
          "Guardamos também o que você cria e configura no app: seu nível de inglês e o resultado do teste de nível, suas preferências, os professores que você criou e o histórico de conversas.",
        ],
      },
      {
        h: "O que não fazemos",
        p: [
          "O Fluento não tem anúncios. Não vendemos, não alugamos e não compartilhamos seus dados para publicidade. Não usamos suas gravações para nada além de prestar o serviço a você.",
        ],
      },
      {
        h: "Por quanto tempo guardamos",
        p: ["Guardamos seus dados enquanto sua conta existir. Quando você exclui a conta, apagamos tudo."],
      },
      {
        h: "Como excluir sua conta e seus dados",
        p: [
          "No app, vá em Perfil → Excluir conta. Isso apaga sua conta e todos os seus dados: gravações, transcrições, conversas, professores, nível e preferências. A exclusão não pode ser desfeita.",
          "Pela Lei Geral de Proteção de Dados (LGPD), você também pode pedir acesso, correção ou exclusão dos seus dados pelo e-mail de contato abaixo.",
        ],
      },
      {
        h: "Segurança",
        p: [
          "Os dados trafegam por conexão criptografada (HTTPS) e o acesso aos nossos sistemas é restrito. Nenhum sistema é perfeitamente seguro, mas tratamos seus dados com cuidado.",
        ],
      },
      {
        h: "Mudanças nesta política",
        p: ["Se esta política mudar, atualizamos a data no topo e avisamos no app quando a mudança for importante."],
      },
      {
        h: "Contato",
        p: [`Dúvidas ou pedidos sobre seus dados: ${CONTACT_EMAIL}.`],
      },
    ],
  },
  en: {
    title: "Privacy policy",
    updated: "Last updated November 30, 2026",
    intro:
      "This policy explains, in plain language, what data Fluento collects, why, who it is shared with and how to delete all of it. Fluento is an app for practising English by talking with AI teachers.",
    sections: [
      {
        h: "Data we receive from Google",
        p: [
          "You sign in to Fluento with your Google account. From Google we receive only your name, your email address and your profile photo.",
          "We use them to create and identify your account, show your name and photo in the app, and contact you about your account when needed. We do not access your email, contacts, files, calendar or any other data in your Google account.",
          "Fluento's use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.",
        ],
      },
      {
        h: "Voice recordings and transcripts",
        p: [
          "When you speak in the app, we store the recording of your voice and the transcript of what you said in our database and object storage, so you can review past conversations, replay your recordings and follow your progress.",
          "To analyse your speech, we send the recording and the conversation context to Google Gemini, Google's AI service. Gemini transcribes the audio and evaluates grammar, vocabulary and pronunciation. Google handles that data under the Gemini API terms.",
        ],
      },
      {
        h: "What runs on our own server",
        p: [
          "The teachers' voices are generated by Kokoro, and each word is lined up with the audio by Whisper. Both run on our server: for these tasks your data is not sent to third parties.",
        ],
      },
      {
        h: "Other account data",
        p: [
          "We also store what you create and set up in the app: your English level and placement test result, your preferences, the teachers you created and your conversation history.",
        ],
      },
      {
        h: "What we don't do",
        p: [
          "Fluento has no ads. We do not sell, rent or share your data for advertising. We use your recordings only to provide the service to you.",
        ],
      },
      {
        h: "How long we keep data",
        p: ["We keep your data while your account exists. When you delete the account, we delete everything."],
      },
      {
        h: "How to delete your account and data",
        p: [
          "In the app, go to Profile → Delete account. This deletes your account and all your data: recordings, transcripts, conversations, teachers, level and preferences. Deletion cannot be undone.",
          "Under Brazil's data protection law (LGPD) you can also ask to access, correct or delete your data by writing to the contact address below.",
        ],
      },
      {
        h: "Security",
        p: [
          "Data travels over an encrypted connection (HTTPS) and access to our systems is restricted. No system is perfectly secure, but we handle your data with care.",
        ],
      },
      {
        h: "Changes to this policy",
        p: ["If this policy changes, we update the date at the top and tell you in the app when the change matters."],
      },
      {
        h: "Contact",
        p: [`Questions or requests about your data: ${CONTACT_EMAIL}.`],
      },
    ],
  },
};

export const terms: Record<"pt" | "en", LegalDoc> = {
  pt: {
    title: "Termos de uso",
    updated: "Atualizados em 30 de novembro de 2026",
    intro:
      "Estes termos são as regras para usar o Fluento. Ao criar uma conta ou usar o app, você concorda com eles. Leia também a Política de privacidade, que explica como tratamos seus dados.",
    sections: [
      {
        h: "O serviço",
        p: [
          "O Fluento é um app para praticar inglês por voz com professores de inteligência artificial. Ele ajuda você a treinar, mas não é um curso certificado e não substitui professores, exames ou certificações oficiais.",
        ],
      },
      {
        h: "Sua conta",
        p: [
          "Você entra com sua conta Google e é responsável pelo que acontece nela. Você precisa ter pelo menos 13 anos; se tiver menos de 18, use o app com a autorização dos seus pais ou responsáveis.",
        ],
      },
      {
        h: "Uso aceitável",
        p: [
          "Use o Fluento para praticar inglês. Não é permitido: usar o app para conteúdo ilegal, de ódio, assédio ou exploração; gravar outras pessoas sem o consentimento delas; criar professores que se passem por pessoas reais de forma enganosa; tentar invadir, sobrecarregar, automatizar ou fazer engenharia reversa do serviço; ou usá-lo para burlar limites ou revender acesso.",
        ],
      },
      {
        h: "O feedback da IA pode estar errado",
        p: [
          "As correções, as notas de pronúncia, o nível e as respostas dos professores são gerados por inteligência artificial. Eles podem conter erros, soar estranhos ou não se aplicar ao seu caso. Use como apoio ao estudo, não como avaliação oficial nem como conselho profissional.",
        ],
      },
      {
        h: "Seu conteúdo",
        p: [
          "Suas gravações, transcrições e os professores que você cria continuam sendo seus. Você nos dá permissão limitada para guardar e processar esse conteúdo apenas para prestar o serviço, o que inclui enviá-lo ao Google Gemini para análise, como descrito na Política de privacidade.",
        ],
      },
      {
        h: "Serviço “como está”",
        p: [
          "O Fluento é oferecido como está e conforme disponível. Podemos mudar, pausar ou encerrar funções, e o serviço pode ficar fora do ar. Na máxima extensão permitida pela lei, não nos responsabilizamos por danos indiretos ou pela perda de dados decorrente do uso do app. Nada aqui limita direitos que você tenha pelo Código de Defesa do Consumidor.",
        ],
      },
      {
        h: "Encerramento da conta",
        p: [
          "Você pode excluir sua conta a qualquer momento em Perfil → Excluir conta, o que apaga todos os seus dados. Podemos suspender ou encerrar contas que violem estes termos ou coloquem o serviço ou outras pessoas em risco.",
        ],
      },
      {
        h: "Mudanças nestes termos",
        p: [
          "Se mudarmos estes termos, atualizamos a data no topo e avisamos no app quando a mudança for importante. Continuar usando o Fluento depois disso significa aceitar a nova versão.",
        ],
      },
      {
        h: "Lei aplicável",
        p: [
          "Estes termos seguem as leis do Brasil. Eventuais disputas serão resolvidas no foro do domicílio do consumidor, conforme a legislação brasileira.",
        ],
      },
      {
        h: "Contato",
        p: [`Dúvidas sobre estes termos: ${CONTACT_EMAIL}.`],
      },
    ],
  },
  en: {
    title: "Terms of use",
    updated: "Last updated November 30, 2026",
    intro:
      "These terms are the rules for using Fluento. By creating an account or using the app, you agree to them. Please also read the Privacy policy, which explains how we handle your data.",
    sections: [
      {
        h: "The service",
        p: [
          "Fluento is an app for practising spoken English with AI teachers. It helps you practise, but it is not a certified course and does not replace teachers, exams or official certifications.",
        ],
      },
      {
        h: "Your account",
        p: [
          "You sign in with your Google account and are responsible for what happens in it. You must be at least 13; if you are under 18, use the app with your parent's or guardian's permission.",
        ],
      },
      {
        h: "Acceptable use",
        p: [
          "Use Fluento to practise English. You may not: use the app for illegal, hateful, harassing or exploitative content; record other people without their consent; create teachers that deceptively impersonate real people; try to break into, overload, automate or reverse-engineer the service; or use it to get around limits or resell access.",
        ],
      },
      {
        h: "AI feedback may be wrong",
        p: [
          "Corrections, pronunciation notes, your level and the teachers' replies are generated by AI. They can contain mistakes, sound odd or not fit your situation. Use them to support your study, not as an official assessment or professional advice.",
        ],
      },
      {
        h: "Your content",
        p: [
          "Your recordings, transcripts and the teachers you create remain yours. You give us a limited permission to store and process that content only to provide the service, which includes sending it to Google Gemini for analysis, as described in the Privacy policy.",
        ],
      },
      {
        h: "Service “as is”",
        p: [
          "Fluento is provided as is and as available. We may change, pause or retire features, and the service may be unavailable at times. To the fullest extent the law allows, we are not liable for indirect damages or for data loss arising from use of the app. Nothing here limits rights you have under Brazil's Consumer Protection Code.",
        ],
      },
      {
        h: "Account termination",
        p: [
          "You can delete your account at any time under Profile → Delete account, which deletes all your data. We may suspend or close accounts that break these terms or put the service or other people at risk.",
        ],
      },
      {
        h: "Changes to these terms",
        p: [
          "If we change these terms, we update the date at the top and tell you in the app when the change matters. Continuing to use Fluento afterwards means you accept the new version.",
        ],
      },
      {
        h: "Governing law",
        p: [
          "These terms are governed by the laws of Brazil. Disputes will be settled in the courts of the consumer's place of residence, as Brazilian law provides.",
        ],
      },
      {
        h: "Contact",
        p: [`Questions about these terms: ${CONTACT_EMAIL}.`],
      },
    ],
  },
};
