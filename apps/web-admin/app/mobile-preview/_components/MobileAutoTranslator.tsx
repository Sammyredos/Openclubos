"use client";

import React, { useEffect, useRef } from "react";
import { useMobileI18n, type SupportedLanguageCode } from "../_lib/i18n";
import { EXTRA_MOBILE_PHRASES } from "./MobileAutoTranslatorExtra";

type LangMap = { fr: string; es: string; pt: string; ar: string };

/**
 * Comprehensive A–Z UI phrase catalog across all 28 Openclub Golf mobile screens
 * (Splash, Onboarding, Auth, Hub, Tournaments, Filter, Details, Checkout, Play Golf,
 * Scoring, Attestation, Leaderboard, My Rounds, Handicap, Pro Coaching, Friends,
 * Chat, Notifications, Profile Hub & all 9 Profile Sub-Pages).
 *
 * Lookup is case-insensitive on trimmed text so Sentence Case, Title Case, and UPPERCASE
 * variants all translate cleanly while preserving dynamic user data (names, clubs, scores).
 */
const RAW_PHRASES: Record<string, LangMap> = {
  ...EXTRA_MOBILE_PHRASES,
  // ── Splash & Onboarding ──
  "your club. your game. live.": {
    fr: "Votre club. Votre jeu. En direct.",
    es: "Tu club. Tu juego. En vivo.",
    pt: "Seu clube. Seu jogo. Ao vivo.",
    ar: "ناديك. لعبتك. مباشرة.",
  },
  "skip": { fr: "Passer", es: "Omitir", pt: "Pular", ar: "تخطي" },
  "next": { fr: "Suivant", es: "Siguiente", pt: "Próximo", ar: "التالي" },
  "next →": { fr: "Suivant →", es: "Siguiente →", pt: "Próximo →", ar: "التالي ←" },
  "next ›": { fr: "Suivant ›", es: "Siguiente ›", pt: "Próximo ›", ar: "التالي ‹" },
  "featured": { fr: "À la une", es: "Destacado", pt: "Destaque", ar: "مميز" },
  "featured tour": { fr: "Tournoi à la une", es: "Torneo destacado", pt: "Torneio em destaque", ar: "بطولة مميزة" },
  "register now →": { fr: "S'inscrire →", es: "Inscribirse →", pt: "Inscrever-se →", ar: "سجّل الآن ←" },
  "get started": { fr: "Commencer", es: "Comenzar", pt: "Começar", ar: "ابدأ الآن" },
  "official tournaments": {
    fr: "TOURNOIS OFFICIELS",
    es: "TORNEOS OFICIALES",
    pt: "TORNEIOS OFICIAIS",
    ar: "البطولات الرسمية",
  },
  "compete in club & open tournaments": {
    fr: "Participez aux tournois de club et ouverts",
    es: "Compite en torneos de club y abiertos",
    pt: "Dispute torneios de clube e abertos",
    ar: "نافس في بطولات الأندية والبطولات المفتوحة",
  },
  "register in seconds, view your tee time and flight pairings, and follow live leaderboards hole by hole.": {
    fr: "Inscrivez-vous en quelques secondes, consultez votre heure de départ et suivez le classement en direct trou par trou.",
    es: "Regístrate en segundos, consulta tu hora de salida y sigue la clasificación en vivo hoyo por hoyo.",
    pt: "Inscreva-se em segundos, veja seu horário de saída e acompanhe a classificação ao vivo buraco por buraco.",
    ar: "سجّل في ثوانٍ، اعرف وقت انطلاقك ومجموعتك، وتابع لوحة النتائج المباشرة حفرة بحفرة.",
  },
  "live scoring & play golf": {
    fr: "SCORE EN DIRECT & JOUER",
    es: "MARCADOR EN VIVO Y JUGAR",
    pt: "PLACAR AO VIVO E JOGAR",
    ar: "التسجيل المباشر واللعب",
  },
  "score every round & track your handicap": {
    fr: "Enregistrez chaque partie et suivez votre handicap",
    es: "Anota cada ronda y sigue tu hándicap",
    pt: "Registre cada rodada e acompanhe seu handicap",
    ar: "سجّل كل جولة وتابع مؤشر الهانديكاب",
  },
  "play solo rounds, host group games with friends, attest group scorecards, and watch your whs index update automatically.": {
    fr: "Jouez en solo, organisez des parties de groupe entre amis, validez vos cartes et suivez votre index WHS automatiquement.",
    es: "Juega rondas en solitario, organiza partidas de grupo con amigos, certifica tarjetas y ve tu índice WHS actualizarse automáticamente.",
    pt: "Jogue sozinho, organize jogos em grupo com amigos, valide cartões e acompanhe seu índice WHS automaticamente.",
    ar: "العب جولات فردية، نظّم مباريات جماعية مع أصدقائك، وثّق بطاقات النتائج، وشاهد تحديث مؤشر WHS تلقائياً.",
  },
  "coaching & friends": {
    fr: "COACHING & AMIS",
    es: "COACHING Y AMIGOS",
    pt: "COACHING E AMIGOS",
    ar: "التدريب والأصدقاء",
  },
  "book verified pros & play with friends": {
    fr: "Réservez des pros vérifiés et jouez entre amis",
    es: "Reserva pros verificados y juega con amigos",
    pt: "Agende com pros verificados e jogue com amigos",
    ar: "احجز مع مدربين معتمدين والعب مع أصدقائك",
  },
  "book lessons with verified club professionals, get notified when friends tee off, and share your best rounds.": {
    fr: "Réservez des cours avec des pros vérifiés, recevez une alerte quand vos amis jouent et partagez vos meilleures parties.",
    es: "Reserva clases con profesionales verificados, recibe alertas cuando tus amigos salgan al campo y comparte tus mejores rondas.",
    pt: "Agende aulas com profissionais verificados, receba alertas quando amigos jogarem e compartilhe suas melhores rodadas.",
    ar: "احجز دروساً مع محترفي الأندية المعتمدين، وتلقَّ إشعاراً عند انطلاق أصدقائك، وشارك أفضل جولاتك.",
  },
  "live leaderboard": { fr: "CLASSEMENT EN DIRECT", es: "CLASIFICACIÓN EN VIVO", pt: "CLASSIFICAÇÃO AO VIVO", ar: "النتائج المباشرة" },
  "whs handicap": { fr: "HANDICAP WHS", es: "HÁNDICAP WHS", pt: "HANDICAP WHS", ar: "هانديكاب WHS" },
  "attested by marker": { fr: "Validé par le marqueur", es: "Certificado por el marcador", pt: "Validado pelo marcador", ar: "معتمد من المسجّل" },
  "full swing lesson": { fr: "Cours de swing complet", es: "Clase de swing completo", pt: "Aula de swing completo", ar: "درس الضربة الكاملة" },
  "with your club pro": { fr: "Avec votre pro de club", es: "Con tu pro del club", pt: "Com seu pro do clube", ar: "مع محترف ناديك" },
  "verified club pros": { fr: "PROS DE CLUB VÉRIFIÉS", es: "PROS DE CLUB VERIFICADOS", pt: "PROS VERIFICADOS", ar: "محترفو الأندية المعتمدون" },
  "book lessons": { fr: "Réserver un cours", es: "Reservar clases", pt: "Agendar aulas", ar: "احجز دروساً" },
  "already have an account?": { fr: "Déjà un compte ?", es: "¿Ya tienes una cuenta?", pt: "Já tem uma conta?", ar: "هل لديك حساب بالفعل؟" },

  // ── Auth (Login, Register, Verify, Forgot, Reset) ──
  "welcome back": { fr: "Bon retour", es: "Bienvenido de nuevo", pt: "Bem-vindo de volta", ar: "مرحباً بعودتك" },
  "sign in to see your tournaments and scores.": {
    fr: "Connectez-vous pour voir vos tournois et scores.",
    es: "Inicia sesión para ver tus torneos y resultados.",
    pt: "Entre para ver seus torneios e pontuações.",
    ar: "سجّل الدخول لعرض بطولاتك ونتائجك.",
  },
  "continue with google": { fr: "Continuer avec Google", es: "Continuar con Google", pt: "Continuar com Google", ar: "المتابعة باستخدام Google" },
  "or": { fr: "OU", es: "O", pt: "OU", ar: "أو" },
  "email address": { fr: "Adresse e-mail", es: "Correo electrónico", pt: "Endereço de e-mail", ar: "البريد الإلكتروني" },
  "password": { fr: "Mot de passe", es: "Contraseña", pt: "Senha", ar: "كلمة المرور" },
  "confirm password": { fr: "Confirmer le mot de passe", es: "Confirmar contraseña", pt: "Confirmar senha", ar: "تأكيد كلمة المرور" },
  "passwords do not match.": { fr: "Les mots de passe ne correspondent pas.", es: "Las contraseñas no coinciden.", pt: "As senhas não coincidem.", ar: "كلمتا المرور غير متطابقتين." },
  "remember me": { fr: "Se souvenir de moi", es: "Recordarme", pt: "Lembrar de mim", ar: "تذكرني" },
  "forgot password?": { fr: "Mot de passe oublié ?", es: "¿Olvidaste tu contraseña?", pt: "Esqueceu a senha?", ar: "نسيت كلمة المرور؟" },
  "sign in": { fr: "Se connecter", es: "Iniciar sesión", pt: "Entrar", ar: "تسجيل الدخول" },
  "create account": { fr: "Créer un compte", es: "Crear cuenta", pt: "Criar conta", ar: "إنشاء حساب" },
  "create your account": { fr: "Créez votre compte", es: "Crea tu cuenta", pt: "Crie sua conta", ar: "أنشئ حسابك" },
  "your golf profile": { fr: "Votre profil de golf", es: "Tu perfil de golf", pt: "Seu perfil de golfe", ar: "ملفك في الغولف" },
  "contact and alerts": { fr: "Contact et alertes", es: "Contacto y alertas", pt: "Contato e alertas", ar: "التواصل والتنبيهات" },
  "verify your email": { fr: "Vérifiez votre e-mail", es: "Verifica tu correo", pt: "Verifique seu e-mail", ar: "تحقق من بريدك الإلكتروني" },
  "set new password": { fr: "Nouveau mot de passe", es: "Nueva contraseña", pt: "Nova senha", ar: "تعيين كلمة مرور جديدة" },
  "first name": { fr: "Prénom", es: "Nombre", pt: "Nome", ar: "الاسم الأول" },
  "last name": { fr: "Nom", es: "Apellido", pt: "Sobrenome", ar: "اسم العائلة" },
  "continue": { fr: "Continuer", es: "Continuar", pt: "Continuar", ar: "متابعة" },
  "how would you describe your game?": { fr: "Comment décririez-vous votre jeu ?", es: "¿Cómo describirías tu juego?", pt: "Como você descreve seu jogo?", ar: "كيف تصف مستواك في اللعب؟" },
  "beginner": { fr: "Débutant", es: "Principiante", pt: "Iniciante", ar: "مبتدئ" },
  "club golfer": { fr: "Golfeur de club", es: "Golfista de club", pt: "Golfista de clube", ar: "لاعب نادي" },
  "professional": { fr: "Professionnel", es: "Profesional", pt: "Profissional", ar: "محترف" },
  "official handicap index": { fr: "Index de handicap officiel", es: "Índice de hándicap oficial", pt: "Índice de handicap oficial", ar: "مؤشر الهانديكاب الرسمي" },
  "home golf club": { fr: "Club de golf principal", es: "Club de golf local", pt: "Clube de golfe", ar: "نادي الغولف الرئيسي" },
  "gender": { fr: "Genre", es: "Género", pt: "Gênero", ar: "الجنس" },
  "male": { fr: "Homme", es: "Masculino", pt: "Masculino", ar: "ذكر" },
  "female": { fr: "Femme", es: "Femenino", pt: "Feminino", ar: "أنثى" },
  "date of birth": { fr: "Date de naissance", es: "Fecha de nacimiento", pt: "Data de nascimento", ar: "تاريخ الميلاد" },
  "add a photo (optional)": { fr: "Ajouter une photo (optionnel)", es: "Añadir foto (opcional)", pt: "Adicionar foto (opcional)", ar: "إضافة صورة (اختياري)" },
  "upload": { fr: "Importer", es: "Subir", pt: "Enviar", ar: "رفع" },
  "change": { fr: "Changer", es: "Cambiar", pt: "Alterar", ar: "تغيير" },
  "mobile phone number": { fr: "Numéro de téléphone", es: "Número de teléfono", pt: "Número de telefone", ar: "رقم الهاتف المحمول" },
  "state": { fr: "État / Région", es: "Estado / Región", pt: "Estado", ar: "الولاية / المنطقة" },
  "city / lga": { fr: "Ville", es: "Ciudad", pt: "Cidade", ar: "المدينة" },
  "tee times and pairings": { fr: "Heures de départ et groupes", es: "Horarios de salida y grupos", pt: "Horários de saída e grupos", ar: "أوقات الانطلاق والمجموعات" },
  "live scores": { fr: "Scores en direct", es: "Resultados en vivo", pt: "Placares ao vivo", ar: "النتائج المباشرة" },
  "already a member?": { fr: "Déjà membre ?", es: "¿Ya eres miembro?", pt: "Já é membro?", ar: "هل أنت عضو بالفعل؟" },
  "change email": { fr: "Changer d'e-mail", es: "Cambiar correo", pt: "Alterar e-mail", ar: "تغيير البريد الإلكتروني" },
  "send reset link": { fr: "Envoyer le lien", es: "Enviar enlace", pt: "Enviar link", ar: "إرسال رابط إعادة التعيين" },
  "update password": { fr: "Mettre à jour le mot de passe", es: "Actualizar contraseña", pt: "Atualizar senha", ar: "تحديث كلمة المرور" },

  // ── Home Hub & Navigation ──
  "home": { fr: "Accueil", es: "Inicio", pt: "Início", ar: "الرئيسية" },
  "discover": { fr: "Découvrir", es: "Explorar", pt: "Explorar", ar: "استكشف" },
  "play golf": { fr: "Jouer", es: "Jugar", pt: "Jogar", ar: "العب" },
  "booking": { fr: "Réserver", es: "Reservas", pt: "Reservas", ar: "الحجوزات" },
  "profile": { fr: "Profil", es: "Perfil", pt: "Perfil", ar: "الملف" },
  "friends on the course": { fr: "Amis sur le parcours", es: "Amigos en el campo", pt: "Amigos no campo", ar: "أصدقاء في الملعب" },
  "upcoming tournaments": { fr: "Tournois à venir", es: "Próximos torneos", pt: "Próximos torneios", ar: "البطولات القادمة" },
  "featured tournaments": { fr: "Tournois à la une", es: "Torneos destacados", pt: "Torneios em destaque", ar: "بطولات مميزة" },
  "live tournament": { fr: "Tournoi en direct", es: "Torneo en vivo", pt: "Torneio ao vivo", ar: "بطولة مباشرة" },
  "quick actions": { fr: "Actions rapides", es: "Acciones rápidas", pt: "Ações rápidas", ar: "إجراءات سريعة" },
  "view all": { fr: "Voir tout", es: "Ver todo", pt: "Ver tudo", ar: "عرض الكل" },
  "see all": { fr: "Tout voir", es: "Ver todo", pt: "Ver tudo", ar: "عرض الكل" },
  "notifications": { fr: "Notifications", es: "Notificaciones", pt: "Notificações", ar: "الإشعارات" },
  "leaderboard": { fr: "Classement", es: "Clasificación", pt: "Classificação", ar: "لوحة النتائج" },

  // ── Tournaments, Details, Filter & Checkout ──
  "tournaments": { fr: "Tournois", es: "Torneos", pt: "Torneios", ar: "البطولات" },
  "upcoming": { fr: "À venir", es: "Próximos", pt: "Próximos", ar: "القادمة" },
  "ongoing": { fr: "En cours", es: "En curso", pt: "Ao vivo", ar: "الجارية" },
  "completed": { fr: "Terminés", es: "Finalizados", pt: "Concluídos", ar: "المنتهية" },
  "all": { fr: "Tous", es: "Todos", pt: "Todos", ar: "الكل" },
  "all fees": { fr: "Tous les tarifs", es: "Todas las tarifas", pt: "Todas as taxas", ar: "جميع الرسوم" },
  "free": { fr: "Gratuit", es: "Gratis", pt: "Grátis", ar: "مجاني" },
  "view details": { fr: "Voir les détails", es: "Ver detalles", pt: "Ver detalhes", ar: "عرض التفاصيل" },
  "register now": { fr: "S'inscrire", es: "Inscribirse", pt: "Inscrever-se", ar: "سجّل الآن" },
  "join tournament": { fr: "Rejoindre le tournoi", es: "Unirse al torneo", pt: "Entrar no torneio", ar: "انضم للبطولة" },
  "registered": { fr: "Inscrit", es: "Inscrito", pt: "Inscrito", ar: "مسجّل" },
  "joinable": { fr: "OUVERT", es: "DISPONIBLE", pt: "ABERTO", ar: "متاح" },
  "waitlisted": { fr: "LISTE D'ATTENTE", es: "LISTA DE ESPERA", pt: "LISTA DE ESPERA", ar: "قائمة الانتظار" },
  "entry fee": { fr: "Frais d'inscription", es: "Cuota de inscripción", pt: "Taxa de inscrição", ar: "رسوم الاشتراك" },
  "fee breakdown": { fr: "Détail des frais", es: "Desglose de tarifas", pt: "Detalhamento de taxas", ar: "تفاصيل الرسوم" },
  "tournament entry fee": { fr: "Frais du tournoi", es: "Cuota del torneo", pt: "Taxa do torneio", ar: "رسوم البطولة" },
  "service charge": { fr: "Frais de service", es: "Cargo por servicio", pt: "Taxa de serviço", ar: "رسوم الخدمة" },
  "total payable": { fr: "Total à payer", es: "Total a pagar", pt: "Total a pagar", ar: "الإجمالي المستحق" },
  "overview": { fr: "Aperçu", es: "Resumen", pt: "Visão geral", ar: "نظرة عامة" },
  "field": { fr: "Joueurs", es: "Jugadores", pt: "Jogadores", ar: "المشاركون" },
  "flights": { fr: "Groupes", es: "Grupos", pt: "Grupos", ar: "المجموعات" },
  "results": { fr: "Résultats", es: "Resultados", pt: "Resultados", ar: "النتائج" },
  "filters": { fr: "Filtres", es: "Filtros", pt: "Filtros", ar: "الفلاتر" },
  "apply filters": { fr: "Appliquer", es: "Aplicar", pt: "Aplicar", ar: "تطبيق" },
  "reset": { fr: "Réinitialiser", es: "Restablecer", pt: "Redefinir", ar: "إعادة تعيين" },

  // ── Play Golf, Scoring, Rounds & Handicap ──
  "normal round": { fr: "Partie normale", es: "Ronda normal", pt: "Rodada normal", ar: "جولة عادية" },
  "group game": { fr: "Partie de groupe", es: "Partida de grupo", pt: "Jogo em grupo", ar: "مباراة جماعية" },
  "group games": { fr: "Parties de groupe", es: "Partidas de grupo", pt: "Jogos em grupo", ar: "مباريات جماعية" },
  "start round": { fr: "Démarrer", es: "Iniciar ronda", pt: "Iniciar rodada", ar: "ابدأ الجولة" },
  "start a group game": { fr: "Lancer une partie de groupe", es: "Iniciar una partida de grupo", pt: "Iniciar um jogo em grupo", ar: "ابدأ مباراة جماعية" },
  "join group game": { fr: "Rejoindre la partie de groupe", es: "Unirse a la partida de grupo", pt: "Entrar no jogo em grupo", ar: "انضم إلى المباراة الجماعية" },
  "create group game": { fr: "Créer une partie de groupe", es: "Crear partida de grupo", pt: "Criar jogo em grupo", ar: "إنشاء مباراة جماعية" },
  "group game name": { fr: "Nom de la partie de groupe", es: "Nombre de la partida de grupo", pt: "Nome do jogo em grupo", ar: "اسم المباراة الجماعية" },
  "group game venue": { fr: "Lieu de la partie de groupe", es: "Sede de la partida de grupo", pt: "Local do jogo em grupo", ar: "مكان المباراة الجماعية" },
  "group game results": { fr: "Résultats de la partie de groupe", es: "Resultados de la partida de grupo", pt: "Resultados do jogo em grupo", ar: "نتائج المباراة الجماعية" },
  "group game winner": { fr: "Vainqueur de la partie de groupe", es: "Ganador de la partida de grupo", pt: "Vencedor do jogo em grupo", ar: "الفائز بالمباراة الجماعية" },
  "group game invite": { fr: "Invitation à une partie de groupe", es: "Invitación a partida de grupo", pt: "Convite para jogo em grupo", ar: "دعوة لمباراة جماعية" },
  "group game lobby updates": { fr: "Mises à jour du salon de partie", es: "Actualizaciones de la sala de partida", pt: "Atualizações do lobby do jogo", ar: "تحديثات ردهة المباراة الجماعية" },
  "untitled group game": { fr: "Partie de groupe sans titre", es: "Partida de grupo sin título", pt: "Jogo em grupo sem título", ar: "مباراة جماعية بدون عنوان" },
  "upcoming group game": { fr: "Partie de groupe à venir", es: "Próxima partida de grupo", pt: "Próximo jogo em grupo", ar: "مباراة جماعية قادمة" },
  "upcoming group games": { fr: "Parties de groupe à venir", es: "Próximas partidas de grupo", pt: "Próximos jogos em grupo", ar: "مباريات جماعية قادمة" },
  "resume active group game": { fr: "Reprendre la partie de groupe active", es: "Reanudar partida de grupo activa", pt: "Retomar jogo em grupo ativo", ar: "استئناف المباراة الجماعية النشطة" },
  "cancel group game?": { fr: "Annuler la partie de groupe ?", es: "¿Cancelar partida de grupo?", pt: "Cancelar jogo em grupo?", ar: "إلغاء المباراة الجماعية؟" },
  "leave group game?": { fr: "Quitter la partie de groupe ?", es: "¿Salir de la partida de grupo?", pt: "Sair do jogo em grupo?", ar: "مغادرة المباراة الجماعية؟" },
  "start group game": { fr: "Lancer la partie de groupe", es: "Iniciar partida de grupo", pt: "Iniciar jogo em grupo", ar: "بدء المباراة الجماعية" },
  "group games (": { fr: "Parties de groupe (", es: "Partidas de grupo (", pt: "Jogos em grupo (", ar: "مباريات جماعية (" },
  "how do group game join codes work?": {
    fr: "Comment fonctionnent les codes d'accès aux parties de groupe ?",
    es: "¿Cómo funcionan los códigos para unirse a partidas de grupo?",
    pt: "Como funcionam os códigos de acesso aos jogos em grupo?",
    ar: "كيف تعمل رموز الانضمام إلى المباريات الجماعية؟",
  },
  "stroke play": { fr: "Jeu par coups", es: "Juego por golpes", pt: "Jogo por tacadas", ar: "لعب الضربات" },
  "strokeplay": { fr: "Jeu par coups", es: "Juego por golpes", pt: "Jogo por tacadas", ar: "لعب الضربات" },
  "stableford": { fr: "Stableford (pts)", es: "Stableford (pts)", pt: "Stableford (pts)", ar: "ستابلفورد (نقاط)" },
  "services": { fr: "Services", es: "Servicios", pt: "Serviços", ar: "الخدمات" },
  "active plan": { fr: "Forfait actif", es: "Plan activo", pt: "Plano ativo", ar: "الباقة النشطة" },
  "upgrade": { fr: "Améliorer", es: "Mejorar", pt: "Atualizar", ar: "ترقية" },
  "renew": { fr: "Renouveler", es: "Renovar", pt: "Renovar", ar: "تجديد" },
  "top plan": { fr: "Forfait max", es: "Plan máximo", pt: "Plano máximo", ar: "أعلى باقة" },
  "upgrade plan": { fr: "Améliorer le forfait", es: "Mejorar plan", pt: "Fazer upgrade", ar: "ترقية الباقة" },
  "renew plan": { fr: "Renouveler le forfait", es: "Renovar plan", pt: "Renovar plano", ar: "تجديد الباقة" },
  "remaining days carry over automatically": {
    fr: "Les jours restants sont reportés automatiquement",
    es: "Los días restantes se acumulan automáticamente",
    pt: "Os dias restantes são acumulados automaticamente",
    ar: "تُضاف الأيام المتبقية تلقائياً إلى باقتك",
  },
  "6-month": { fr: "6 mois", es: "6 meses", pt: "6 meses", ar: "6 أشهر" },
  "6-month plan": { fr: "Forfait 6 mois", es: "Plan de 6 meses", pt: "Plano de 6 meses", ar: "باقة 6 أشهر" },
  "yearly plan": { fr: "Forfait annuel", es: "Plan anual", pt: "Plano anual", ar: "الباقة السنوية" },
  "renew yearly plan": { fr: "Renouveler le forfait annuel", es: "Renovar plan anual", pt: "Renovar plano anual", ar: "تجديد الباقة السنوية" },
  "0% lesson commission": { fr: "0 % de commission sur les cours", es: "0 % de comisión en clases", pt: "0% de comissão nas aulas", ar: "0% عمولة على الدروس" },
  "select →": { fr: "Choisir →", es: "Elegir →", pt: "Escolher →", ar: "اختر ←" },
  "delete": { fr: "Supprimer", es: "Eliminar", pt: "Excluir", ar: "حذف" },
  "confirmed": { fr: "Confirmé", es: "Confirmado", pt: "Confirmado", ar: "مؤكد" },
  "no show": { fr: "Absent", es: "No asistió", pt: "Não compareceu", ar: "لم يحضر" },
  "no-show": { fr: "Absent", es: "No asistió", pt: "Não compareceu", ar: "لم يحضر" },
  "tee times": { fr: "Heures de départ", es: "Horarios de salida", pt: "Horários de saída", ar: "أوقات الانطلاق" },
  "starts, pairings, results": {
    fr: "Départs, groupes, résultats",
    es: "Salidas, grupos, resultados",
    pt: "Saídas, grupos, resultados",
    ar: "الانطلاق، المجموعات، النتائج",
  },
  "social activity": {
    fr: "Activité sociale",
    es: "Actividad social",
    pt: "Atividade social",
    ar: "النشاط الاجتماعي",
  },
  "join codes & lobby changes": {
    fr: "Codes d'accès et changements du salon",
    es: "Códigos de acceso y cambios de sala",
    pt: "Códigos de entrada e alterações do lobby",
    ar: "رموز الانضمام وتحديثات الردهة",
  },
  "next step": { fr: "Étape suivante", es: "Siguiente paso", pt: "Próximo passo", ar: "الخطوة التالية" },
  "next hole": { fr: "Trou suivant", es: "Siguiente hoyo", pt: "Próximo buraco", ar: "الحفرة التالية" },
  "pro coaching": { fr: "Coaching Pro", es: "Entrenamiento Pro", pt: "Treino Pro", ar: "التدريب الاحترافي" },
  "venue": { fr: "Lieu", es: "Sede", pt: "Local", ar: "المكان" },
  "ongoing round": { fr: "Partie en cours", es: "Ronda en curso", pt: "Rodada em andamento", ar: "جولة جارية" },
  "ongoing tournament": { fr: "Tournoi en cours", es: "Torneo en curso", pt: "Torneio em andamento", ar: "بطولة جارية" },
  "registered tournament": { fr: "Tournoi inscrit", es: "Torneo registrado", pt: "Torneio inscrito", ar: "بطولة مسجلة" },
  "tournament already scheduled": { fr: "Tournoi déjà programmé", es: "Torneo ya programado", pt: "Torneio já agendado", ar: "بطولة مجدولة بالفعل" },
  "ongoing tournament on this day": { fr: "Tournoi en cours ce jour-là", es: "Torneo en curso este día", pt: "Torneio em andamento neste dia", ar: "بطولة جارية في هذا اليوم" },
  "pro lesson schedule clash": { fr: "Conflit d'horaire de cours Pro", es: "Conflicto de horario de clase Pro", pt: "Conflito de horário de aula Pro", ar: "تعارض في موعد الدرس الاحترافي" },
  "view registered tournament": { fr: "Voir le tournoi inscrit", es: "Ver torneo registrado", pt: "Ver torneio inscrito", ar: "عرض البطولة المسجلة" },
  "view ongoing tournament": { fr: "Voir le tournoi en cours", es: "Ver torneo en curso", pt: "Ver torneio em andamento", ar: "عرض البطولة الجارية" },
  "view / reschedule lesson": { fr: "Voir / Reprogrammer le cours", es: "Ver / Reprogramar clase", pt: "Ver / Reagendar aula", ar: "عرض / إعادة جدولة الدرس" },
  "you are already registered for another tournament that overlaps this date.": {
    fr: "Vous êtes déjà inscrit à un autre tournoi qui chevauche cette date.",
    es: "Ya estás registrado en otro torneo que coincide con esta fecha.",
    pt: "Você já está inscrito em outro torneio que coincide com esta data.",
    ar: "أنت مسجل بالفعل في بطولة أخرى تتعارض مع هذا التاريخ.",
  },
  "you currently have an ongoing tournament running on this date and cannot double-book another event or lesson.": {
    fr: "Vous avez déjà un tournoi en cours à cette date et ne pouvez pas réserver un autre événement ou cours.",
    es: "Actualmente tienes un torneo en curso en esta fecha y no puedes reservar otro evento o clase.",
    pt: "Você já tem um torneio em andamento nesta data e não pode reservar outro evento ou aula.",
    ar: "لديك حالياً بطولة جارية في هذا التاريخ ولا يمكنك حجز فعالية أو درس آخر.",
  },
  "all clubs": { fr: "Tous les clubs", es: "Todos los clubes", pt: "Todos os clubes", ar: "جميع الأندية" },
  "all courses": { fr: "Tous les parcours", es: "Todos los campos", pt: "Todos os campos", ar: "جميع الملاعب" },
  "all rounds": { fr: "Toutes les parties", es: "Todas las rondas", pt: "Todas as rodadas", ar: "جميع الجولات" },
  "all tours": { fr: "Tous les tournois", es: "Todos los torneos", pt: "Todos os torneios", ar: "جميع البطولات" },
  "all pros": { fr: "Tous les Pros", es: "Todos los Pros", pt: "Todos os Pros", ar: "جميع المدربين" },
  "all specialties": { fr: "Toutes les spécialités", es: "Todas las especialidades", pt: "Todas as especialidades", ar: "جميع التخصصات" },
  "par": { fr: "Par", es: "Par", pt: "Par", ar: "بار" },
  "birdie": { fr: "Birdie", es: "Birdie", pt: "Birdie", ar: "بيردي" },
  "eagle": { fr: "Eagle", es: "Eagle", pt: "Eagle", ar: "إيغل" },
  "albatross": { fr: "Albatros", es: "Albatros", pt: "Albatroz", ar: "ألباتروس" },
  "bogey": { fr: "Bogey", es: "Bogey", pt: "Bogey", ar: "بوغي" },
  "double bogey": { fr: "Double bogey", es: "Doble bogey", pt: "Duplo bogey", ar: "دبل بوغي" },
  "triple bogey": { fr: "Triple bogey", es: "Triple bogey", pt: "Triplo bogey", ar: "تريبل بوغي" },
  "birdie (−1)": { fr: "Birdie (−1)", es: "Birdie (−1)", pt: "Birdie (−1)", ar: "بيردي (−1)" },
  "eagle (−2)": { fr: "Eagle (−2)", es: "Eagle (−2)", pt: "Eagle (−2)", ar: "إيغل (−2)" },
  "par (e)": { fr: "Par (E)", es: "Par (E)", pt: "Par (E)", ar: "بار (E)" },
  "bogey (+1)": { fr: "Bogey (+1)", es: "Bogey (+1)", pt: "Bogey (+1)", ar: "بوغي (+1)" },
  "double bogey (+2)": { fr: "Double bogey (+2)", es: "Doble bogey (+2)", pt: "Duplo bogey (+2)", ar: "دبل بوغي (+2)" },
  // ── Tee Box Options ──
  "black tees": { fr: "Départs noirs", es: "Tees negros", pt: "Tees pretos", ar: "نقاط الانطلاق السوداء" },
  "blue tees": { fr: "Départs bleus", es: "Tees azules", pt: "Tees azuis", ar: "نقاط الانطلاق الزرقاء" },
  "white tees": { fr: "Départs blancs", es: "Tees blancos", pt: "Tees brancos", ar: "نقاط الانطلاق البيضاء" },
  "yellow tees": { fr: "Départs jaunes", es: "Tees amarillos", pt: "Tees amarelos", ar: "نقاط الانطلاق الصفراء" },
  "red tees": { fr: "Départs rouges", es: "Tees rojos", pt: "Tees vermelhos", ar: "نقاط الانطلاق الحمراء" },
  "gold tees": { fr: "Départs or", es: "Tees dorados", pt: "Tees dourados", ar: "نقاط الانطلاق الذهبية" },
  "longest": { fr: "les plus longs", es: "más largos", pt: "mais longos", ar: "الأطول" },
  "standard": { fr: "standard", es: "estándar", pt: "padrão", ar: "قياسي" },
  "intermediate": { fr: "intermédiaires", es: "intermedios", pt: "intermediários", ar: "متوسط" },
  "forward": { fr: "avancés", es: "adelantados", pt: "avançados", ar: "أمامي" },
  "shortest": { fr: "les plus courts", es: "más cortos", pt: "mais curtos", ar: "الأقصر" },
  "black tees · longest": { fr: "Départs noirs · les plus longs", es: "Tees negros · más largos", pt: "Tees pretos · mais longos", ar: "نقاط سوداء · الأطول" },
  "blue tees · standard": { fr: "Départs bleus · standard", es: "Tees azules · estándar", pt: "Tees azuis · padrão", ar: "نقاط زرقاء · قياسي" },
  "white tees · intermediate": { fr: "Départs blancs · intermédiaires", es: "Tees blancos · intermedios", pt: "Tees brancos · intermediários", ar: "نقاط بيضاء · متوسط" },
  "yellow tees · forward": { fr: "Départs jaunes · avancés", es: "Tees amarillos · adelantados", pt: "Tees amarelos · avançados", ar: "نقاط صفراء · أمامي" },
  "red tees · shortest": { fr: "Départs rouges · les plus courts", es: "Tees rojos · más cortos", pt: "Tees vermelhos · mais curtos", ar: "نقاط حمراء · الأقصر" },
  // ── Filter Tabs & Plan Pricing Labels ──
  "official tours": { fr: "Tournois officiels", es: "Torneos oficiales", pt: "Torneios oficiais", ar: "البطولات الرسمية" },
  "normal rounds": { fr: "Parties classiques", es: "Rondas normales", pt: "Rodadas normais", ar: "الجولات العادية" },
  "/ year": { fr: "/ an", es: "/ año", pt: "/ ano", ar: "/ سنة" },
  "/ 6 months": { fr: "/ 6 mois", es: "/ 6 meses", pt: "/ 6 meses", ar: "/ 6 أشهر" },
  "/ month": { fr: "/ mois", es: "/ mes", pt: "/ mês", ar: "/ شهر" },
  "/mo billed annually · priority pro ranking & unlimited services": {
    fr: "/mois facturé annuellement · Classement Pro prioritaire et services illimités",
    es: "/mes facturado anualmente · Posición Pro prioritaria y servicios ilimitados",
    pt: "/mês cobrado anualmente · Destaque Pro prioritário e serviços ilimitados",
    ar: "/شهرياً تُدفع سنوياً · أولوية الظهور للمدربين وخدمات غير محدودة",
  },
  "/mo billed semi-annually · unlimited lessons & calendar": {
    fr: "/mois facturé semestriellement · Cours illimités et calendrier",
    es: "/mes facturado semestralmente · Clases ilimitadas y calendario",
    pt: "/mês cobrado semestralmente · Aulas ilimitadas e calendário",
    ar: "/شهرياً تُدفع كل 6 أشهر · دروس غير محدودة وتقويم مباشر",
  },
  "keep 100% of every lesson fee (0% platform commission)": {
    fr: "Gardez 100 % de chaque tarif de cours (0 % de commission)",
    es: "Quédate con el 100 % de cada clase (0 % de comisión)",
    pt: "Fique com 100% de cada aula (0% de comissão da plataforma)",
    ar: "احتفظ بـ 100% من رسوم كل درس (0% عمولة للمنصة)",
  },
  "pay in advance or pay onsite. let players pay online or cash/pos at the club": {
    fr: "Paiement à l'avance ou sur place. Laissez les joueurs payer en ligne ou au club",
    es: "Pago por adelantado o en el club. Permite pagos en línea o efectivo/TPV",
    pt: "Pagamento antecipado ou no clube. Aceite online ou dinheiro/POS no local",
    ar: "الدفع المسبق أو في النادي. اسمح للاعبين بالدفع عبر الإنترنت أو نقداً/بطاقة في النادي",
  },
  "instant rescheduling and a live calendar. set weekly hours and block days off": {
    fr: "Reprogrammation instantanée et calendrier en direct. Définissez vos horaires et jours de repos",
    es: "Reprogramación instantánea y calendario en vivo. Configura horarios y días libres",
    pt: "Reagendamento instantâneo e calendário ao vivo. Defina horários e dias de folga",
    ar: "إعادة جدولة فورية وتقويم مباشر. حدّد ساعاتك الأسبوعية وأيام الإجازة",
  },
  "verified club pro badge and payouts. withdraw online earnings to your bank": {
    fr: "Badge Pro de club vérifié et virements. Retirez vos gains en ligne vers votre banque",
    es: "Insignia de Pro verificado y retiros. Transfiere tus ganancias en línea a tu banco",
    pt: "Selo Pro verificado e repasses. Transfira seus ganhos online para o banco",
    ar: "شارة مدرب النادي المعتمد والسحوبات. اسحب أرباحك مباشرة إلى حسابك البنكي",
  },
  "coaching pro": { fr: "Coaching Pro", es: "Entrenamiento Pro", pt: "Treino Pro", ar: "التدريب الاحترافي" },
  "swing analysis": { fr: "Analyse du swing", es: "Análisis de swing", pt: "Análise de swing", ar: "تحليل الضربة" },
  "full swing": { fr: "Grand jeu", es: "Swing completo", pt: "Swing completo", ar: "الضربة الكاملة" },
  "short game": { fr: "Petit jeu", es: "Juego corto", pt: "Jogo curto", ar: "اللعب القصير" },
  "putting": { fr: "Putting", es: "Putting", pt: "Putting", ar: "الباتينغ" },
  "bunker": { fr: "Bunker", es: "Búnker", pt: "Banca", ar: "اللعب من الرمل" },
  "bunker play": { fr: "Sortie de bunker", es: "Juego de búnker", pt: "Jogo de banca", ar: "اللعب من الرمل" },
  "course management": { fr: "Stratégie de parcours", es: "Estrategia de campo", pt: "Estratégia de campo", ar: "إدارة الملعب" },
  "playing lesson": { fr: "Cours sur parcours", es: "Clase en campo", pt: "Aula em campo", ar: "درس في الملعب" },
  "juniors": { fr: "Juniors", es: "Juveniles", pt: "Juniores", ar: "الناشئون" },
  "mental game": { fr: "Mental", es: "Juego mental", pt: "Jogo mental", ar: "التركيز الذهني" },
  "fitness": { fr: "Préparation physique", es: "Preparación física", pt: "Condicionamento", ar: "اللياقة البدنية" },
  "golf fitness": { fr: "Fitness golf", es: "Fitness de golf", pt: "Condicionamento físico", ar: "لياقة الغولف" },
  "beginners": { fr: "Débutants", es: "Principiantes", pt: "Iniciantes", ar: "المبتدئون" },
  "club fitting": { fr: "Fitting de clubs", es: "Fitting de palos", pt: "Fitting de tacos", ar: "تعديل وملاءمة المضارب" },
  "monthly": { fr: "Mensuel", es: "Mensual", pt: "Mensal", ar: "شهري" },
  "mid-yearly": { fr: "Semestriel", es: "Semestral", pt: "Semestral", ar: "نصف سنوي" },
  "yearly": { fr: "Annuel", es: "Anual", pt: "Anual", ar: "سنوي" },
  "0% commission studio active": {
    fr: "Studio 0 % commission actif",
    es: "Estudio 0 % comisión activo",
    pt: "Estúdio 0% comissão ativo",
    ar: "الاستوديو نشط بعمولة 0%",
  },
  "published to your club's book a pro directory": {
    fr: "Publié dans l'annuaire Réserver un Pro de votre club",
    es: "Publicado en el directorio Reservar un Pro de tu club",
    pt: "Publicado no diretório Agendar um Pro do seu clube",
    ar: "يُنشر في دليل احجز مدرباً الخاص بناديك",
  },
  "what players will learn": {
    fr: "Ce que les joueurs apprendront",
    es: "Qué aprenderán los jugadores",
    pt: "O que os jogadores vão aprender",
    ar: "ماذا سيتعلم اللاعبون",
  },
  "short description of drills, focus areas, or equipment needed...": {
    fr: "Courte description des exercices, objectifs ou matériel requis...",
    es: "Breve descripción de ejercicios, enfoque o equipo necesario...",
    pt: "Breve descrição de exercícios, foco ou equipamento necessário...",
    ar: "وصف قصير للتمارين ومجالات التركيز أو المعدات المطلوبة...",
  },
  "duration (mins)": { fr: "Durée (min)", es: "Duración (min)", pt: "Duração (min)", ar: "المدة (دقائق)" },
  "you keep 100% · 0% commission": {
    fr: "Vous gardez 100 % · 0 % commission",
    es: "Te quedas el 100 % · 0 % comisión",
    pt: "Você fica com 100% · 0% comissão",
    ar: "تحتفظ بـ 100% · عمولة 0%",
  },
  "rest gap": { fr: "Pause", es: "Pausa", pt: "Intervalo", ar: "فترة راحة" },
  "1 = private · 2+ = group": {
    fr: "1 = Privé · 2+ = Groupe",
    es: "1 = Privada · 2+ = Grupo",
    pt: "1 = Privada · 2+ = Grupo",
    ar: "1 = فردي · +2 = جماعي",
  },
  "1 = single · 2+ = pack": {
    fr: "1 = Unique · 2+ = Forfait",
    es: "1 = Suelta · 2+ = Paquete",
    pt: "1 = Avulsa · 2+ = Pacote",
    ar: "1 = مفرد · +2 = باقة",
  },
  "buffer after lesson": {
    fr: "Temps après le cours",
    es: "Margen tras la clase",
    pt: "Intervalo após aula",
    ar: "فاصل بعد الدرس",
  },
  "private": { fr: "Privé", es: "Privada", pt: "Privada", ar: "فردي" },
  "group": { fr: "Groupe", es: "Grupo", pt: "Grupo", ar: "جماعي" },
  "single": { fr: "Unique", es: "Suelta", pt: "Avulsa", ar: "مفرد" },
  "pack": { fr: "Forfait", es: "Paquete", pt: "Pacote", ar: "باقة" },
  "mins": { fr: "min", es: "min", pt: "min", ar: "دقيقة" },
  "lesson bookings are managed in your my lessons hub.": {
    fr: "Vos réservations de cours sont gérées dans l'espace Mes cours.",
    es: "Las reservas de clases se gestionan en tu espacio Mis clases.",
    pt: "As reservas de aulas são gerenciadas na aba Minhas aulas.",
    ar: "تُدار حجوزات الدروس في قسم دروسي.",
  },
  "your services": { fr: "Vos services", es: "Tus servicios", pt: "Seus serviços", ar: "خدماتك" },
  "public booking link copied!": {
    fr: "Lien de réservation public copié !",
    es: "¡Enlace público de reserva copiado!",
    pt: "Link público de agendamento copiado!",
    ar: "تم نسخ رابط الحجز العام!",
  },
  "book for a player": {
    fr: "Réserver pour un joueur",
    es: "Reservar para un jugador",
    pt: "Agendar para um jogador",
    ar: "احجز للاعب",
  },
  "schedule on behalf of a golfer & notify via email": {
    fr: "Planifiez pour un golfeur et notifiez-le par e-mail",
    es: "Programa por un golfista y notifícalo por correo",
    pt: "Agende em nome de um golfista e notifique por e-mail",
    ar: "احجز نيابةً عن لاعب وأشعره عبر البريد الإلكتروني",
  },
  "player receives an email & app notification": {
    fr: "Le joueur reçoit un e-mail et une notification",
    es: "El jugador recibe un correo y una notificación",
    pt: "O jogador recebe um e-mail e uma notificação",
    ar: "يتلقى اللاعب إشعاراً بالبريد والتطبيق",
  },
  "registered players": { fr: "Joueurs inscrits", es: "Jugadores registrados", pt: "Jogadores cadastrados", ar: "اللاعبون المسجلون" },
  "new golfer": { fr: "Nouveau golfeur", es: "Nuevo golfista", pt: "Novo golfista", ar: "لاعب جديد" },
  "confirm booking & email player": {
    fr: "Confirmer et envoyer par e-mail",
    es: "Confirmar y enviar correo",
    pt: "Confirmar e enviar e-mail",
    ar: "تأكيد الحجز وإرسال البريد",
  },
  "lesson booked by your coach": {
    fr: "Cours réservé par votre coach",
    es: "Clase reservada por tu entrenador",
    pt: "Aula agendada pelo seu treinador",
    ar: "حجز مدربك درساً لك",
  },
  "pack expiry — time to finish all lessons": {
    fr: "Validité du forfait — Délai pour tout utiliser",
    es: "Validez del paquete — Plazo para completar",
    pt: "Validade do pacote — Prazo para concluir",
    ar: "صلاحية الباقة — مدة إكمال جميع الدروس",
  },
  "30 days": { fr: "30 jours", es: "30 días", pt: "30 dias", ar: "30 يوماً" },
  "60 days": { fr: "60 jours", es: "60 días", pt: "60 dias", ar: "60 يوماً" },
  "90 days": { fr: "90 jours", es: "90 días", pt: "90 dias", ar: "90 يوماً" },
  "6 months": { fr: "6 mois", es: "6 meses", pt: "6 meses", ar: "6 أشهر" },
  "1 year": { fr: "1 an", es: "1 año", pt: "1 ano", ar: "سنة واحدة" },
  "no expiry": { fr: "Sans expiration", es: "Sin vencimiento", pt: "Sem validade", ar: "بلا انتهاء" },
  "confirm lesson (pay onsite)": {
    fr: "Confirmer le cours (Sur place)",
    es: "Confirmar clase (En el club)",
    pt: "Confirmar aula (No clube)",
    ar: "تأكيد الدرس (الدفع في النادي)",
  },
  "confirm lesson": { fr: "Confirmer le cours", es: "Confirmar clase", pt: "Confirmar aula", ar: "تأكيد الدرس" },
  "services offered": { fr: "Services proposés", es: "Servicios ofrecidos", pt: "Serviços oferecidos", ar: "الخدمات المتاحة" },
  "student reviews": { fr: "Avis des élèves", es: "Reseñas de alumnos", pt: "Avaliações", ar: "تقييمات الطلاب" },
  "total": { fr: "Total", es: "Total", pt: "Total", ar: "الإجمالي" },
  "final": { fr: "Final", es: "Final", pt: "Final", ar: "نهائي" },
  // Recent Coaching UI: Book for a Player, Home Club, Share Sheet, Pro Coupons & Blurred Waiting Bookings
  "no open slots on this date. try another day.": {
    fr: "Aucun créneau libre à cette date. Essayez un autre jour.",
    es: "No hay horarios disponibles en esta fecha. Prueba otro día.",
    pt: "Sem horários disponíveis nesta data. Tente outro dia.",
    ar: "لا توجد أوقات متاحة في هذا التاريخ. جرّب يوماً آخر.",
  },
  "no open slots on this date. pick another day above.": {
    fr: "Aucun créneau libre à cette date. Choisissez un autre jour ci-dessus.",
    es: "No hay horarios disponibles en esta fecha. Elige otro día arriba.",
    pt: "Sem horários disponíveis nesta data. Escolha outro dia acima.",
    ar: "لا توجد أوقات متاحة في هذا التاريخ. اختر يوماً آخر أعلاه.",
  },
  "loading slots...": {
    fr: "Chargement des créneaux...",
    es: "Cargando horarios...",
    pt: "Carregando horários...",
    ar: "جاري تحميل الأوقات...",
  },
  "home club": { fr: "Club d'origine", es: "Club de origen", pt: "Clube de origem", ar: "النادي الرئيسي" },
  "home golf club *": { fr: "Club de golf *", es: "Club de golf *", pt: "Clube de golfe *", ar: "نادي الغولف *" },
  "select home golf club": {
    fr: "Sélectionner le club de golf",
    es: "Seleccionar club de golf",
    pt: "Selecionar clube de golfe",
    ar: "اختر نادي الغولف الرئيسي",
  },
  "search golf clubs...": {
    fr: "Rechercher des clubs de golf...",
    es: "Buscar clubes de golf...",
    pt: "Pesquisar clubes de golfe...",
    ar: "ابحث عن أندية الغولف...",
  },
  "none (not a member of a club)": {
    fr: "Aucun (non membre d'un club)",
    es: "Ninguno (sin club)",
    pt: "Nenhum (não é membro)",
    ar: "لا يوجد (لست عضواً في نادٍ)",
  },
  "coaching service": { fr: "Service de coaching", es: "Servicio de coaching", pt: "Serviço de coaching", ar: "خدمة التدريب" },
  "lesson date": { fr: "Date du cours", es: "Fecha de la clase", pt: "Data da aula", ar: "تاريخ الدرس" },
  "select lesson date": { fr: "Choisir la date du cours", es: "Seleccionar fecha", pt: "Selecionar data da aula", ar: "اختر تاريخ الدرس" },
  "choose an upcoming date for this coaching session": {
    fr: "Choisissez une date à venir pour cette séance",
    es: "Elige una fecha próxima para esta sesión",
    pt: "Escolha uma data futura para esta sessão",
    ar: "اختر تاريخاً قادماً لهذه الجلسة التدريبية",
  },
  "available time slots": { fr: "Créneaux disponibles", es: "Horarios disponibles", pt: "Horários disponíveis", ar: "الأوقات المتاحة" },
  "coach note (optional)": { fr: "Note du coach (facultatif)", es: "Nota del entrenador (opcional)", pt: "Nota do treinador (opcional)", ar: "ملاحظة المدرب (اختياري)" },
  "e.g. bring driver and 7-iron...": {
    fr: "ex. Apportez votre driver et fer 7...",
    es: "ej. Trae tu driver y hierro 7...",
    pt: "ex. Traga seu driver e ferro 7...",
    ar: "مثال: أحضر الدرايفر والحديد 7...",
  },
  "booking & notifying...": {
    fr: "Réservation et notification...",
    es: "Reservando y notificando...",
    pt: "Agendando e notificando...",
    ar: "جاري الحجز والإشعار...",
  },
  "first name *": { fr: "Prénom *", es: "Nombre *", pt: "Nome *", ar: "الاسم الأول *" },
  "last name *": { fr: "Nom *", es: "Apellido *", pt: "Sobrenome *", ar: "اسم العائلة *" },
  "email address *": { fr: "Adresse e-mail *", es: "Correo electrónico *", pt: "E-mail *", ar: "البريد الإلكتروني *" },
  "phone number *": { fr: "Téléphone *", es: "Teléfono *", pt: "Telefone *", ar: "رقم الهاتف *" },
  "gender *": { fr: "Genre *", es: "Género *", pt: "Gênero *", ar: "الجنس *" },
  "select gender": { fr: "Sélectionner le genre", es: "Seleccionar género", pt: "Selecionar gênero", ar: "اختر الجنس" },
  "share booking link": { fr: "Partager le lien de réservation", es: "Compartir enlace de reserva", pt: "Compartilhar link de agendamento", ar: "مشاركة رابط الحجز" },
  "send your public coaching page directly to golfers": {
    fr: "Envoyez votre page publique directement aux golfeurs",
    es: "Envía tu página pública directamente a los golfistas",
    pt: "Envie sua página pública diretamente aos golfistas",
    ar: "أرسل صفحة التدريب العامة مباشرة إلى اللاعبين",
  },
  "more apps (device share)": {
    fr: "Plus d'apps (Partage appareil)",
    es: "Más apps (Compartir)",
    pt: "Mais apps (Compartilhar)",
    ar: "تطبيقات أخرى (مشاركة الجهاز)",
  },
  "have a coupon code?": { fr: "Avez-vous un code promo ?", es: "¿Tienes un código de cupón?", pt: "Tem um cupom?", ar: "هل لديك رمز قسيمة؟" },
  "redeem a superadmin coupon to unlock months free": {
    fr: "Utilisez un coupon SuperAdmin pour débloquer des mois gratuits",
    es: "Canjea un cupón de SuperAdmin para obtener meses gratis",
    pt: "Resgate um cupom do SuperAdmin para ganhar meses grátis",
    ar: "استخدم قسيمة المشرف العام للحصول على أشهر مجانية",
  },
  "enter coupon code": { fr: "Saisir le code promo", es: "Ingresa el código", pt: "Digite o código do cupom", ar: "أدخل رمز القسيمة" },
  "redeem": { fr: "Utiliser", es: "Canjear", pt: "Resgatar", ar: "تطبيق" },
  "or redeem a coupon code": { fr: "Ou utiliser un code promo", es: "O canjea un código de cupón", pt: "Ou resgate um cupom", ar: "أو استخدم رمز قسيمة" },
  "renew your pro plan or redeem a coupon to view golfer's details": {
    fr: "Renouvelez votre forfait Pro ou utilisez un coupon pour voir les détails du golfeur",
    es: "Renueva tu Plan Pro o canjea un cupón para ver los detalles del golfista",
    pt: "Renove seu Plano Pro ou resgate um cupom para ver os detalhes do golfista",
    ar: "جدّد خطتك الاحترافية أو استخدم قسيمة لعرض تفاصيل اللاعب",
  },
  "new lesson booked · renew plan": {
    fr: "Nouveau cours réservé · Renouveler",
    es: "Nueva clase reservada · Renovar plan",
    pt: "Nova aula agendada · Renovar plano",
    ar: "حجز درس جديد · جدّد خطتك",
  },
  "pro coaching plan activated!": {
    fr: "Forfait Coaching Pro activé !",
    es: "¡Plan de Coaching Pro activado!",
    pt: "Plano de Coaching Pro ativado!",
    ar: "تم تفعيل خطة التدريب الاحترافية!",
  },
  // Deep Audit — Complete ProCoachingScreen Coverage (Headers, Labels, Modals, Payouts, Availability, Checkout)
  "a day": { fr: "Un jour", es: "Un día", pt: "Um dia", ar: "يوم واحد" },
  "multiple days": { fr: "Plusieurs jours", es: "Varios días", pt: "Vários dias", ar: "عدة أيام" },
  "active lesson packs": { fr: "FORFAITS ACTIFS", es: "PAQUETES ACTIVOS", pt: "PACOTES ATIVOS", ar: "الباقات النشطة" },
  "all golf clubs": { fr: "TOUS LES CLUBS DE GOLF", es: "TODOS LOS CLUBES", pt: "TODOS OS CLUBES", ar: "جميع أندية الغولف" },
  "your home club": { fr: "VOTRE CLUB D'ORIGINE", es: "TU CLUB DE ORIGEN", pt: "SEU CLUBE DE ORIGEM", ar: "ناديك الرئيسي" },
  "amount due": { fr: "MONTANT DÛ", es: "MONTO A PAGAR", pt: "VALOR A PAGAR", ar: "المبلغ المستحق" },
  "available": { fr: "DISPONIBLE", es: "DISPONIBLE", pt: "DISPONÍVEL", ar: "متاح" },
  "available earnings": { fr: "GAINS DISPONIBLES", es: "GANANCIAS DISPONIBLES", pt: "GANHOS DISPONÍVEIS", ar: "الأرباح المتاحة" },
  "account name": { fr: "Nom du titulaire", es: "Nombre de la cuenta", pt: "Nome da conta", ar: "اسم الحساب" },
  "add service": { fr: "Ajouter un service", es: "Añadir servicio", pt: "Adicionar serviço", ar: "إضافة خدمة" },
  "amount": { fr: "Montant", es: "Monto", pt: "Valor", ar: "المبلغ" },
  "booking code": { fr: "CODE DE RÉSERVATION", es: "CÓDIGO DE RESERVA", pt: "CÓDIGO DA RESERVA", ar: "رمز الحجز" },
  "back to home": { fr: "Retour à l'accueil", es: "Volver al inicio", pt: "Voltar ao início", ar: "العودة للرئيسية" },
  "bank country": { fr: "Pays de la banque", es: "País del banco", pt: "País do banco", ar: "دولة البنك" },
  "bank name": { fr: "Nom de la banque", es: "Nombre del banco", pt: "Nome do banco", ar: "اسم البنك" },
  "block date": { fr: "Bloquer une date", es: "Bloquear fecha", pt: "Bloquear data", ar: "حظر تاريخ" },
  "book": { fr: "Réserver", es: "Reservar", pt: "Agendar", ar: "حجز" },
  "book next": { fr: "Réserver le suivant", es: "Reservar siguiente", pt: "Agendar próxima", ar: "احجز التالي" },
  "book a session with a verified club pro to see it here.": {
    fr: "Réservez une séance avec un Pro vérifié pour la voir ici.",
    es: "Reserva una sesión con un Pro verificado para verla aquí.",
    pt: "Agende uma sessão com um Pro verificado para vê-la aqui.",
    ar: "احجز جلسة مع مدرب معتمد لتظهر هنا.",
  },
  "checkout": { fr: "PAIEMENT", es: "PAGO", pt: "PAGAMENTO", ar: "الدفع" },
  "choose date": { fr: "CHOISIR LA DATE", es: "ELEGIR FECHA", pt: "ESCOLHER DATA", ar: "اختر التاريخ" },
  "coaching": { fr: "COACHING", es: "COACHING", pt: "COACHING", ar: "التدريب" },
  "coaching bio": { fr: "BIO COACHING", es: "BIO DE COACHING", pt: "BIO DE COACHING", ar: "نبذة التدريب" },
  "coaching session": { fr: "SÉANCE DE COACHING", es: "SESIÓN DE COACHING", pt: "SESSÃO DE COACHING", ar: "جلسة تدريب" },
  "cvv": { fr: "CVV", es: "CVV", pt: "CVV", ar: "رمز الأمان" },
  "card number": { fr: "Numéro de carte", es: "Número de tarjeta", pt: "Número do cartão", ar: "رقم البطاقة" },
  "cash / pos at club": { fr: "Espèces / TPE au club", es: "Efectivo / TPV en el club", pt: "Dinheiro / maquininha no clube", ar: "نقداً أو بالبطاقة في النادي" },
  "change payment method": { fr: "Changer de mode de paiement", es: "Cambiar método de pago", pt: "Alterar forma de pagamento", ar: "تغيير طريقة الدفع" },
  "clear search": { fr: "Effacer la recherche", es: "Borrar búsqueda", pt: "Limpar busca", ar: "مسح البحث" },
  "club": { fr: "Club", es: "Club", pt: "Clube", ar: "النادي" },
  "club professionals": { fr: "Pros du club", es: "Profesionales del club", pt: "Profissionais do clube", ar: "مدربو النادي" },
  "coaching category": { fr: "Catégorie de coaching", es: "Categoría de coaching", pt: "Categoria de coaching", ar: "فئة التدريب" },
  "confirm booking": { fr: "Confirmer la réservation", es: "Confirmar reserva", pt: "Confirmar reserva", ar: "تأكيد الحجز" },
  "confirming payment": { fr: "Confirmation du paiement", es: "Confirmando pago", pt: "Confirmando pagamento", ar: "جاري تأكيد الدفع" },
  "contact support": { fr: "Contacter le support", es: "Contactar soporte", pt: "Falar com suporte", ar: "التواصل مع الدعم" },
  "copy": { fr: "Copier", es: "Copiar", pt: "Copiar", ar: "نسخ" },
  "days off / unavailable dates": { fr: "JOURS OFF / INDISPONIBILITÉS", es: "DÍAS LIBRES / NO DISPONIBLES", pt: "FOLGAS / DATAS INDISPONÍVEIS", ar: "أيام الإجازة / غير المتاحة" },
  "duration": { fr: "DURÉE", es: "DURACIÓN", pt: "DURAÇÃO", ar: "المدة" },
  "days off": { fr: "Jours off", es: "Días libres", pt: "Dias de folga", ar: "أيام الإجازة" },
  "describe the issue (e.g. lesson did not take place)...": {
    fr: "Décrivez le problème (ex. le cours n'a pas eu lieu)...",
    es: "Describe el problema (ej. la clase no se realizó)...",
    pt: "Descreva o problema (ex. a aula não aconteceu)...",
    ar: "صف المشكلة (مثال: لم يُعقد الدرس)...",
  },
  "download receipt": { fr: "Télécharger le reçu", es: "Descargar recibo", pt: "Baixar recibo", ar: "تحميل الإيصال" },
  "experience": { fr: "EXPÉRIENCE", es: "EXPERIENCIA", pt: "EXPERIÊNCIA", ar: "الخبرة" },
  "edit bio": { fr: "Modifier la bio", es: "Editar bio", pt: "Editar bio", ar: "تعديل النبذة" },
  "edit coaching bio": { fr: "Modifier la bio coaching", es: "Editar bio de coaching", pt: "Editar bio de coaching", ar: "تعديل نبذة التدريب" },
  "end date": { fr: "Date de fin", es: "Fecha de fin", pt: "Data de término", ar: "تاريخ الانتهاء" },
  "exceeds available balance. upcoming lessons unlock once marked completed.": {
    fr: "Dépasse le solde disponible. Les cours à venir se débloquent une fois terminés.",
    es: "Supera el saldo disponible. Las clases próximas se liberan al completarse.",
    pt: "Excede o saldo disponível. Aulas futuras liberam após concluídas.",
    ar: "يتجاوز الرصيد المتاح. تتحرر أرباح الدروس القادمة بعد إكمالها.",
  },
  "expires in": { fr: "Expire dans", es: "Expira en", pt: "Expira em", ar: "تنتهي خلال" },
  "expiry date": { fr: "Date d'expiration", es: "Fecha de vencimiento", pt: "Validade", ar: "تاريخ الانتهاء" },
  "flexible 30-day access · upgrade to yearly anytime": {
    fr: "Accès flexible 30 jours · Passez à l'annuel à tout moment",
    es: "Acceso flexible 30 días · Cambia al anual cuando quieras",
    pt: "Acesso flexível de 30 dias · Mude para o anual quando quiser",
    ar: "وصول مرن لـ 30 يوماً · يمكنك الترقية للسنوي في أي وقت",
  },
  "from time": { fr: "Heure de début", es: "Hora de inicio", pt: "Hora de início", ar: "من الساعة" },
  "how should players pay?": { fr: "Comment les joueurs paient-ils ?", es: "¿Cómo pagan los jugadores?", pt: "Como os jogadores pagam?", ar: "كيف يدفع اللاعبون؟" },
  "i agree to the coaching booking and rescheduling policy.": {
    fr: "J'accepte la politique de réservation et de report de coaching.",
    es: "Acepto la política de reservas y reprogramación de coaching.",
    pt: "Concordo com a política de agendamento e reagendamento.",
    ar: "أوافق على سياسة حجز وإعادة جدولة التدريب.",
  },
  "included in your studio": { fr: "Inclus dans votre studio", es: "Incluido en tu estudio", pt: "Incluído no seu estúdio", ar: "مشمول في الاستوديو" },
  "lessons": { fr: "Cours", es: "Clases", pt: "Aulas", ar: "دروس" },
  "locked": { fr: "VERROUILLÉ", es: "BLOQUEADO", pt: "BLOQUEADO", ar: "مغلق" },
  "lesson confirmed!": { fr: "Cours confirmé !", es: "¡Clase confirmada!", pt: "Aula confirmada!", ar: "تم تأكيد الدرس!" },
  "loading players...": { fr: "Chargement des joueurs...", es: "Cargando jugadores...", pt: "Carregando jogadores...", ar: "جاري تحميل اللاعبين..." },
  "manage": { fr: "Gérer", es: "Gestionar", pt: "Gerenciar", ar: "إدارة" },
  "mark completed": { fr: "Marquer terminé", es: "Marcar completada", pt: "Marcar concluída", ar: "تحديد كمكتمل" },
  "method": { fr: "Méthode", es: "Método", pt: "Método", ar: "الطريقة" },
  "mid-yearly plan": { fr: "Forfait semestriel", es: "Plan semestral", pt: "Plano semestral", ar: "الخطة نصف السنوية" },
  "monthly plan": { fr: "Forfait mensuel", es: "Plan mensual", pt: "Plano mensal", ar: "الخطة الشهرية" },
  "money debited but no confirmation?": {
    fr: "Débité sans confirmation ?",
    es: "¿Cobrado sin confirmación?",
    pt: "Debitado sem confirmação?",
    ar: "تم الخصم دون تأكيد؟",
  },
  "my coaching": { fr: "Mon Coaching", es: "Mi Coaching", pt: "Meu Coaching", ar: "تدريبي" },
  "no coaching slots available on this date. try another day.": {
    fr: "Aucun créneau de coaching disponible ce jour-là. Essayez un autre jour.",
    es: "No hay horarios de coaching en esta fecha. Prueba otro día.",
    pt: "Sem horários de coaching nesta data. Tente outro dia.",
    ar: "لا توجد أوقات تدريب متاحة في هذا التاريخ. جرّب يوماً آخر.",
  },
  "no golf clubs match your search.": {
    fr: "Aucun club de golf ne correspond à votre recherche.",
    es: "Ningún club de golf coincide con tu búsqueda.",
    pt: "Nenhum clube de golfe encontrado.",
    ar: "لا توجد أندية غولف تطابق بحثك.",
  },
  "no paid lesson transactions yet.": {
    fr: "Aucune transaction de cours payé pour le moment.",
    es: "Aún no hay transacciones de clases pagadas.",
    pt: "Nenhuma transação de aula paga ainda.",
    ar: "لا توجد معاملات دروس مدفوعة بعد.",
  },
  "no verified pros found": { fr: "Aucun Pro vérifié trouvé", es: "No se encontraron Pros verificados", pt: "Nenhum Pro verificado encontrado", ar: "لم يتم العثور على مدربين معتمدين" },
  "no verified student reviews yet.": {
    fr: "Aucun avis vérifié pour le moment.",
    es: "Aún no hay reseñas verificadas.",
    pt: "Ainda não há avaliações verificadas.",
    ar: "لا توجد تقييمات موثقة بعد.",
  },
  "other options": { fr: "AUTRES OPTIONS", es: "OTRAS OPCIONES", pt: "OUTRAS OPÇÕES", ar: "خيارات أخرى" },
  "online before lesson": { fr: "En ligne avant le cours", es: "En línea antes de la clase", pt: "Online antes da aula", ar: "عبر الإنترنت قبل الدرس" },
  "open my coaching studio": { fr: "Ouvrir Mon Studio Coaching", es: "Abrir Mi Estudio de Coaching", pt: "Abrir Meu Estúdio de Coaching", ar: "افتح استوديو التدريب" },
  "optional": { fr: "Facultatif", es: "Opcional", pt: "Opcional", ar: "اختياري" },
  "paid": { fr: "PAYÉ", es: "PAGADO", pt: "PAGO", ar: "مدفوع" },
  "pay with": { fr: "Payer avec", es: "Pagar con", pt: "Pagar com", ar: "الدفع عبر" },
  "pay with a gateway": { fr: "PAYER VIA PASSERELLE", es: "PAGAR CON PASARELA", pt: "PAGAR COM GATEWAY", ar: "الدفع عبر بوابة الدفع" },
  "payment method": { fr: "Mode de paiement", es: "Método de pago", pt: "Forma de pagamento", ar: "طريقة الدفع" },
  "pdf document": { fr: "Document PDF", es: "Documento PDF", pt: "Documento PDF", ar: "ملف PDF" },
  "pending": { fr: "EN ATTENTE", es: "PENDIENTE", pt: "PENDENTE", ar: "قيد الانتظار" },
  "png image": { fr: "Image PNG", es: "Imagen PNG", pt: "Imagem PNG", ar: "صورة PNG" },
  "price breakdown": { fr: "DÉTAIL DU PRIX", es: "DESGLOSE DE PRECIO", pt: "DETALHAMENTO", ar: "تفاصيل السعر" },
  "paid amount": { fr: "Montant payé", es: "Monto pagado", pt: "Valor pago", ar: "المبلغ المدفوع" },
  "pay onsite": { fr: "Payer sur place", es: "Pagar en el club", pt: "Pagar no clube", ar: "الدفع في النادي" },
  "pay in advance": { fr: "Payer en ligne", es: "Pagar por adelantado", pt: "Pagar antecipado", ar: "الدفع المسبق" },
  "payment failed": { fr: "Échec du paiement", es: "Pago fallido", pt: "Falha no pagamento", ar: "فشل الدفع" },
  "payments are encrypted and secured": {
    fr: "Les paiements sont chiffrés et sécurisés",
    es: "Los pagos están cifrados y protegidos",
    pt: "Pagamentos criptografados e seguros",
    ar: "المدفوعات مشفرة وآمنة",
  },
  "payout requests": { fr: "Demandes de versement", es: "Solicitudes de retiro", pt: "Solicitações de repasse", ar: "طلبات السحب" },
  "players": { fr: "Joueurs", es: "Jugadores", pt: "Jogadores", ar: "اللاعبون" },
  "previewing your public profile": { fr: "Aperçu de votre profil public", es: "Vista previa de tu perfil público", pt: "Prévia do seu perfil público", ar: "معاينة ملفك العام" },
  "pro coaching plan": { fr: "Forfait Coaching Pro", es: "Plan de Coaching Pro", pt: "Plano de Coaching Pro", ar: "خطة التدريب الاحترافية" },
  "pro profile": { fr: "Profil du Pro", es: "Perfil del Pro", pt: "Perfil do Pro", ar: "ملف المدرب" },
  "pro studio": { fr: "Studio Pro", es: "Estudio Pro", pt: "Estúdio Pro", ar: "استوديو المدرب" },
  "rate lesson": { fr: "Noter le cours", es: "Calificar clase", pt: "Avaliar aula", ar: "تقييم الدرس" },
  "rate your lesson": { fr: "Notez votre cours", es: "Califica tu clase", pt: "Avalie sua aula", ar: "قيّم درسك" },
  "reason (optional)": { fr: "Motif (facultatif)", es: "Motivo (opcional)", pt: "Motivo (opcional)", ar: "السبب (اختياري)" },
  "report issue": { fr: "Signaler un problème", es: "Reportar problema", pt: "Relatar problema", ar: "الإبلاغ عن مشكلة" },
  "report a lesson issue": { fr: "Signaler un problème", es: "Reportar problema de clase", pt: "Relatar problema na aula", ar: "الإبلاغ عن مشكلة في الدرس" },
  "request payout": { fr: "Demander un versement", es: "Solicitar retiro", pt: "Solicitar repasse", ar: "طلب سحب" },
  "reschedule": { fr: "Reporter", es: "Reprogramar", pt: "Reagendar", ar: "إعادة جدولة" },
  "review your coaching session before payment": {
    fr: "Vérifiez votre séance de coaching avant le paiement",
    es: "Revisa tu sesión de coaching antes de pagar",
    pt: "Revise sua sessão de coaching antes de pagar",
    ar: "راجع جلسة التدريب قبل الدفع",
  },
  "save card for faster bookings": {
    fr: "Enregistrer la carte pour réserver plus vite",
    es: "Guardar tarjeta para reservas más rápidas",
    pt: "Salvar cartão para agendamentos rápidos",
    ar: "حفظ البطاقة لحجوزات أسرع",
  },
  "search by name, email or phone...": {
    fr: "Rechercher par nom, e-mail ou téléphone...",
    es: "Buscar por nombre, correo o teléfono...",
    pt: "Buscar por nome, e-mail ou telefone...",
    ar: "ابحث بالاسم أو البريد أو الهاتف...",
  },
  "search coaches by name or specialty...": {
    fr: "Rechercher un coach par nom ou spécialité...",
    es: "Buscar entrenadores por nombre o especialidad...",
    pt: "Buscar treinadores por nome ou especialidade...",
    ar: "ابحث عن مدرب بالاسم أو التخصص...",
  },
  "search golf clubs or cities...": {
    fr: "Rechercher des clubs de golf ou des villes...",
    es: "Buscar clubes de golf o ciudades...",
    pt: "Buscar clubes de golfe ou cidades...",
    ar: "ابحث عن أندية الغولف أو المدن...",
  },
  "secured by paystack · instant studio activation · cancel anytime": {
    fr: "Sécurisé par Paystack · Activation instantanée · Annulation libre",
    es: "Protegido por Paystack · Activación inmediata · Cancela cuando quieras",
    pt: "Seguro via Paystack · Ativação instantânea · Cancele quando quiser",
    ar: "مؤمّن عبر Paystack · تفعيل فوري · إلغاء في أي وقت",
  },
  "select": { fr: "Choisir", es: "Seleccionar", pt: "Selecionar", ar: "اختيار" },
  "select your bank, then dial the code on your phone.": {
    fr: "Sélectionnez votre banque puis composez le code sur votre téléphone.",
    es: "Selecciona tu banco y marca el código en tu teléfono.",
    pt: "Selecione seu banco e disque o código no celular.",
    ar: "اختر بنكك ثم اطلب الرمز على هاتفك.",
  },
  "select your bank...": { fr: "Sélectionnez votre banque...", es: "Selecciona tu banco...", pt: "Selecione seu banco...", ar: "اختر بنكك..." },
  "self-booking is disabled. players see select to book.": {
    fr: "L'auto-réservation est désactivée. Les joueurs voient Choisir pour réserver.",
    es: "No puedes reservarte a ti mismo. Los jugadores ven Seleccionar.",
    pt: "Autoagendamento desativado. Jogadores veem Selecionar.",
    ar: "الحجز الذاتي معطّل. يرى اللاعبون زر اختيار للحجز.",
  },
  "service": { fr: "Service", es: "Servicio", pt: "Serviço", ar: "الخدمة" },
  "service title": { fr: "Titre du service", es: "Título del servicio", pt: "Título do serviço", ar: "عنوان الخدمة" },
  "share public web booking link": { fr: "Partager le lien web public", es: "Compartir enlace web público", pt: "Compartilhar link público", ar: "مشاركة رابط الحجز العام" },
  "share what helped your game most (optional)...": {
    fr: "Partagez ce qui a le plus amélioré votre jeu (facultatif)...",
    es: "Comparte qué ayudó más a tu juego (opcional)...",
    pt: "Compartilhe o que mais ajudou no seu jogo (opcional)...",
    ar: "شارك ما ساعد لعبتك أكثر (اختياري)...",
  },
  "share your coaching philosophy, certifications, and teaching focus...": {
    fr: "Partagez votre philosophie de coaching, certifications et spécialités...",
    es: "Comparte tu filosofía de coaching, certificaciones y enfoque...",
    pt: "Compartilhe sua filosofia, certificações e foco de ensino...",
    ar: "شارك فلسفتك التدريبية وشهاداتك وتخصصك...",
  },
  "shown on your public coach profile": {
    fr: "Affiché sur votre profil public de coach",
    es: "Visible en tu perfil público de entrenador",
    pt: "Exibido no seu perfil público de treinador",
    ar: "يظهر في ملفك العام كمدرب",
  },
  "specialties": { fr: "Spécialités", es: "Especialidades", pt: "Especialidades", ar: "التخصصات" },
  "start date": { fr: "Date de début", es: "Fecha de inicio", pt: "Data de início", ar: "تاريخ البدء" },
  "tell us what went wrong. payout for this session will be held while our team reviews.": {
    fr: "Expliquez ce qui s'est passé. Le versement sera suspendu pendant l'examen.",
    es: "Cuéntanos qué salió mal. El pago quedará retenido mientras lo revisamos.",
    pt: "Conte o que houve. O repasse ficará retido durante a análise.",
    ar: "أخبرنا بما حدث. سيُعلّق صرف هذه الجلسة أثناء مراجعة فريقنا.",
  },
  "this pro has not published any active coaching services yet.": {
    fr: "Ce Pro n'a pas encore publié de services de coaching actifs.",
    es: "Este Pro aún no ha publicado servicios de coaching activos.",
    pt: "Este Pro ainda não publicou serviços de coaching ativos.",
    ar: "لم ينشر هذا المدرب أي خدمات تدريب نشطة بعد.",
  },
  "to time": { fr: "Heure de fin", es: "Hora de fin", pt: "Hora de término", ar: "إلى الساعة" },
  "transactions": { fr: "Transactions", es: "Transacciones", pt: "Transações", ar: "المعاملات" },
  "try again": { fr: "Réessayer", es: "Intentar de nuevo", pt: "Tentar novamente", ar: "حاول مجدداً" },
  "unavailable": { fr: "Indisponible", es: "No disponible", pt: "Indisponível", ar: "غير متاح" },
  "unavailable full day": { fr: "Indisponible toute la journée", es: "No disponible todo el día", pt: "Indisponível o dia todo", ar: "غير متاح طوال اليوم" },
  "unlock your coaching studio": { fr: "Débloquez votre studio coaching", es: "Desbloquea tu estudio de coaching", pt: "Desbloqueie seu estúdio de coaching", ar: "افتح استوديو التدريب الخاص بك" },
  "verified pro": { fr: "PRO VÉRIFIÉ", es: "PRO VERIFICADO", pt: "PRO VERIFICADO", ar: "مدرب معتمد" },
  "verified": { fr: "Vérifié", es: "Verificado", pt: "Verificado", ar: "موثق" },
  "verifying nuban...": { fr: "Vérification NUBAN...", es: "Verificando NUBAN...", pt: "Verificando NUBAN...", ar: "جاري التحقق من الحساب..." },
  "view my lessons": { fr: "Voir mes cours", es: "Ver mis clases", pt: "Ver minhas aulas", ar: "عرض دروسي" },
  "view receipt": { fr: "Voir le reçu", es: "Ver recibo", pt: "Ver recibo", ar: "عرض الإيصال" },
  "weekly availability": { fr: "Disponibilité hebdo", es: "Disponibilidad semanal", pt: "Disponibilidade semanal", ar: "التوفر الأسبوعي" },
  "withdraw": { fr: "Retirer", es: "Retirar", pt: "Sacar", ar: "سحب" },
  "withdraw directly to your bank account": {
    fr: "Retirez directement sur votre compte bancaire",
    es: "Retira directamente a tu cuenta bancaria",
    pt: "Saque direto para sua conta bancária",
    ar: "اسحب مباشرة إلى حسابك البنكي",
  },
  "write swing thoughts, drills, or practice plan for your student...": {
    fr: "Notez conseils de swing, exercices ou plan d'entraînement...",
    es: "Escribe consejos de swing, ejercicios o plan de práctica...",
    pt: "Escreva dicas de swing, exercícios ou plano de treino...",
    ar: "اكتب ملاحظات السوينغ والتمارين وخطة التدريب للاعب...",
  },
  "you": { fr: "VOUS", es: "TÚ", pt: "VOCÊ", ar: "أنت" },
  "notes & drills": { fr: "Notes & exercices", es: "Notas y ejercicios", pt: "Notas e treinos", ar: "الملاحظات والتمارين" },
  "+ lesson notes & drills": { fr: "+ Notes & exercices", es: "+ Notas y ejercicios", pt: "+ Notas e treinos", ar: "+ ملاحظات وتمارين الدرس" },
  "edit lesson notes & drills": { fr: "Modifier notes & exercices", es: "Editar notas y ejercicios", pt: "Editar notas e treinos", ar: "تعديل ملاحظات وتمارين الدرس" },
  "today": { fr: "Aujourd'hui", es: "Hoy", pt: "Hoje", ar: "اليوم" },
  "yesterday": { fr: "Hier", es: "Ayer", pt: "Ontem", ar: "أمس" },
  "tomorrow": { fr: "Demain", es: "Mañana", pt: "Amanhã", ar: "غداً" },
  "updated": { fr: "Mis à jour", es: "Actualizado", pt: "Atualizado", ar: "محدّث" },
  "single-day event": { fr: "Événement d'un jour", es: "Evento de un día", pt: "Evento de um dia", ar: "فعالية ليوم واحد" },
  "su": { fr: "Di", es: "Do", pt: "Do", ar: "أحد" },
  "mo": { fr: "Lu", es: "Lu", pt: "Se", ar: "إثن" },
  "tu": { fr: "Ma", es: "Ma", pt: "Te", ar: "ثلا" },
  "we": { fr: "Me", es: "Mi", pt: "Qa", ar: "أرب" },
  "th": { fr: "Je", es: "Ju", pt: "Qi", ar: "خمي" },
  "fr": { fr: "Ve", es: "Vi", pt: "Sx", ar: "جمع" },
  "sa": { fr: "Sa", es: "Sá", pt: "Sá", ar: "سبت" },
  "just now": { fr: "À l'instant", es: "Ahora mismo", pt: "Agora mesmo", ar: "الآن" },
  "total adds every round together. tap any player to view their 18-hole scorecard.": {
    fr: "Le total additionne tous les tours. Appuyez sur un joueur pour voir sa carte de 18 trous.",
    es: "El total suma todas las rondas. Toca un jugador para ver su tarjeta de 18 hoyos.",
    pt: "O total soma todas as rodadas. Toque em um jogador para ver seu cartão de 18 buracos.",
    ar: "يجمع الإجمالي كل الجولات معاً. اضغط على أي لاعب لعرض بطاقة نتائجه في 18 حفرة.",
  },
  "good morning": { fr: "Bonjour", es: "Buenos días", pt: "Bom dia", ar: "صباح الخير" },
  "good afternoon": { fr: "Bon après-midi", es: "Buenas tardes", pt: "Boa tarde", ar: "مساء الخير" },
  "good evening": { fr: "Bonsoir", es: "Buenas noches", pt: "Boa noite", ar: "مساء الخير" },
  "all notifications marked as read.": {
    fr: "Toutes les notifications ont été marquées comme lues.",
    es: "Todas las notificaciones se marcaron como leídas.",
    pt: "Todas as notificações foram marcadas como lidas.",
    ar: "تم تحديد جميع الإشعارات كمقروءة.",
  },
  "payout request submitted for processing": {
    fr: "Demande de versement envoyée pour traitement",
    es: "Solicitud de retiro enviada para procesamiento",
    pt: "Solicitação de repasse enviada para processamento",
    ar: "تم إرسال طلب السحب للمعالجة",
  },
  "copied to clipboard": { fr: "Copié dans le presse-papiers", es: "Copiado al portapapeles", pt: "Copiado para a área de transferência", ar: "تم النسخ إلى الحافظة" },
  "link copied": { fr: "Lien copié", es: "Enlace copiado", pt: "Link copiado", ar: "تم نسخ الرابط" },
  "join code copied": { fr: "Code d'accès copié", es: "Código copiado", pt: "Código copiado", ar: "تم نسخ رمز الانضمام" },
  "language & currency saved": { fr: "Langue et devise enregistrées", es: "Idioma y moneda guardados", pt: "Idioma e moeda salvos", ar: "تم حفظ اللغة والعملة" },
  "preferences saved": { fr: "Préférences enregistrées", es: "Preferencias guardadas", pt: "Preferências salvas", ar: "تم حفظ التفضيلات" },
  "profile updated": { fr: "Profil mis à jour", es: "Perfil actualizado", pt: "Perfil atualizado", ar: "تم تحديث الملف الشخصي" },
  "attestation submitted and certified!": {
    fr: "Attestation soumise et certifiée !",
    es: "¡Certificación enviada y validada!",
    pt: "Atestado enviado e certificado!",
    ar: "تم إرسال التصديق واعتماده بنجاح!",
  },
  "your score has been verified successfully.": {
    fr: "Votre score a été vérifié avec succès.",
    es: "Tu puntuación se ha verificado correctamente.",
    pt: "Sua pontuação foi verificada com sucesso.",
    ar: "تم التحقق من نتيجتك بنجاح.",
  },

  // ── Backend Notification Titles ──
  "upcoming lesson (24h)": { fr: "Cours à venir (24h)", es: "Clase próxima (24h)", pt: "Aula próxima (24h)", ar: "درس قادم (24 ساعة)" },
  "payout disbursed": { fr: "Versement effectué", es: "Retiro enviado", pt: "Repasse enviado", ar: "تم صرف السحب" },
  "payout approved": { fr: "Versement approuvé", es: "Retiro aprobado", pt: "Repasse aprovado", ar: "تمت الموافقة على السحب" },
  "payout request submitted": { fr: "Demande de versement envoyée", es: "Solicitud de retiro enviada", pt: "Solicitação de repasse enviada", ar: "تم تقديم طلب السحب" },
  "payout request declined": { fr: "Demande de versement refusée", es: "Solicitud de retiro rechazada", pt: "Solicitação de repasse recusada", ar: "تم رفض طلب السحب" },
  "lesson auto-completed": { fr: "Cours terminé automatiquement", es: "Clase completada automáticamente", pt: "Aula concluída automaticamente", ar: "تم إكمال الدرس تلقائياً" },
  "lesson completed": { fr: "Cours terminé", es: "Clase completada", pt: "Aula concluída", ar: "اكتمل الدرس" },
  "lesson confirmed": { fr: "Cours confirmé", es: "Clase confirmada", pt: "Aula confirmada", ar: "تم تأكيد الدرس" },
  "lesson cancelled": { fr: "Cours annulé", es: "Clase cancelada", pt: "Aula cancelada", ar: "تم إلغاء الدرس" },
  "lesson marked no-show": { fr: "Absence signalée", es: "Marcado como no asistió", pt: "Marcado como ausência", ar: "تم تسجيل عدم حضور" },
  "lesson reminder (tomorrow)": { fr: "Rappel de cours (Demain)", es: "Recordatorio de clase (Mañana)", pt: "Lembrete de aula (Amanhã)", ar: "تذكير بالدرس (غداً)" },
  "lesson rescheduled": { fr: "Cours reprogrammé", es: "Clase reprogramada", pt: "Aula reagendada", ar: "تمت إعادة جدولة الدرس" },
  "lesson starting in 1 hour": { fr: "Cours dans 1 heure", es: "La clase empieza en 1 hora", pt: "Aula começa em 1 hora", ar: "يبدأ الدرس خلال ساعة" },
  "lesson time updated": { fr: "Horaire du cours modifié", es: "Horario de clase actualizado", pt: "Horário da aula atualizado", ar: "تم تحديث موعد الدرس" },
  "lesson under review": { fr: "Cours en cours d'examen", es: "Clase en revisión", pt: "Aula em análise", ar: "الدرس قيد المراجعة" },
  "new lesson booking": { fr: "Nouvelle réservation de cours", es: "Nueva reserva de clase", pt: "Nova reserva de aula", ar: "حجز درس جديد" },
  "new lesson notes & drills": { fr: "Nouvelles notes et exercices", es: "Nuevas notas y ejercicios", pt: "Novas notas e exercícios", ar: "ملاحظات وتمارين جديدة للدرس" },
  "new lesson time proposed": { fr: "Nouvel horaire proposé", es: "Nuevo horario propuesto", pt: "Novo horário proposto", ar: "اقتراح موعد جديد للدرس" },
  "new lesson time declined": { fr: "Nouvel horaire refusé", es: "Nuevo horario rechazado", pt: "Novo horário recusado", ar: "تم رفض الموعد المقترح" },
  "new onsite lesson booked": { fr: "Nouveau cours sur place réservé", es: "Nueva clase presencial reservada", pt: "Nova aula presencial reservada", ar: "تم حجز درس حضوري جديد" },
  "pack lesson booked": { fr: "Cours du forfait réservé", es: "Clase de paquete reservada", pt: "Aula do pacote reservada", ar: "تم حجز درس من الباقة" },
  "group game auto-withdrawn": { fr: "Partie de groupe retirée", es: "Partida de grupo retirada", pt: "Jogo em grupo encerrado", ar: "تم الانسحاب التلقائي من المباراة" },
  "mini tournament auto-withdrawn": { fr: "Partie de groupe retirée", es: "Partida de grupo retirada", pt: "Jogo em grupo encerrado", ar: "تم الانسحاب التلقائي من المباراة" },
  "group game cancelled": { fr: "Partie de groupe annulée", es: "Partida de grupo cancelada", pt: "Jogo em grupo cancelado", ar: "تم إلغاء المباراة الجماعية" },
  "group game expired": { fr: "Partie de groupe expirée", es: "Partida de grupo expirada", pt: "Jogo em grupo expirado", ar: "انتهت صلاحية المباراة الجماعية" },
  "mini tournament expired": { fr: "Partie de groupe expirée", es: "Partida de grupo expirada", pt: "Jogo em grupo expirado", ar: "انتهت صلاحية المباراة الجماعية" },
  "group game updated": { fr: "Partie de groupe mise à jour", es: "Partida de grupo actualizada", pt: "Jogo em grupo atualizado", ar: "تم تحديث المباراة الجماعية" },
  "player joined group game": { fr: "Un joueur a rejoint la partie", es: "Un jugador se unió a la partida", pt: "Jogador entrou no jogo", ar: "انضم لاعب إلى المباراة الجماعية" },
  "player joined mini tournament": { fr: "Un joueur a rejoint la partie", es: "Un jugador se unió a la partida", pt: "Jogador entrou no jogo", ar: "انضم لاعب إلى المباراة الجماعية" },
  "player left group game": { fr: "Un joueur a quitté la partie", es: "Un jugador salió de la partida", pt: "Jogador saiu do jogo", ar: "غادر لاعب المباراة الجماعية" },
  "player withdrew (wd)": { fr: "Retrait de joueur (WD)", es: "Jugador retirado (WD)", pt: "Jogador desistiu (WD)", ar: "انسحاب لاعب (WD)" },
  "no return (nr) recorded": { fr: "No Return (NR) enregistré", es: "No Return (NR) registrado", pt: "No Return (NR) registrado", ar: "تم تسجيل عدم إكمال (NR)" },
  "ongoing round auto-closed": { fr: "Partie en cours fermée", es: "Ronda en curso cerrada", pt: "Rodada encerrada automaticamente", ar: "تم إغلاق الجولة الجارية تلقائياً" },
  "still playing?": { fr: "Toujours en jeu ?", es: "¿Sigues jugando?", pt: "Ainda jogando?", ar: "هل ما زلت تلعب؟" },
  "still on the course?": { fr: "Toujours sur le parcours ?", es: "¿Sigues en el campo?", pt: "Ainda no campo?", ar: "هل ما زلت في الملعب؟" },
  "club membership verified": { fr: "Adhésion au club vérifiée", es: "Membresía del club verificada", pt: "Associação ao clube verificada", ar: "تم توثيق عضوية النادي" },
  "profile update confirmed": { fr: "Modification du profil confirmée", es: "Cambio de perfil confirmado", pt: "Alteração de perfil confirmada", ar: "تم تأكيد تحديث الملف الشخصي" },
  "friend teed off ⛳": { fr: "Un ami a pris le départ ⛳", es: "Un amigo salió al campo ⛳", pt: "Amigo iniciou a rodada ⛳", ar: "انطلق صديق في اللعب ⛳" },
  "pro coaching mode approved!": { fr: "Mode Coaching Pro approuvé !", es: "¡Modo Entrenador Pro aprobado!", pt: "Modo Treinador Pro aprovado!", ar: "تمت الموافقة على وضع التدريب المحترف!" },
  "pro coaching application update": { fr: "Mise à jour de candidature Pro", es: "Actualización de solicitud Pro", pt: "Atualização da candidatura Pro", ar: "تحديث طلب التدريب المحترف" },
  "pro verification status updated": { fr: "Statut de vérification Pro mis à jour", es: "Estado de verificación Pro actualizado", pt: "Status de verificação Pro atualizado", ar: "تم تحديث حالة توثيق المدرب المحترف" },
  "verified club pro approved": { fr: "Pro de club vérifié approuvé", es: "Pro de club verificado aprobado", pt: "Pro de clube verificado aprovado", ar: "تم اعتمادك كمدرب نادي معتمد" },
  "new golf friend connected": { fr: "Nouvel ami de golf connecté", es: "Nuevo amigo de golf conectado", pt: "Novo amigo de golfe conectado", ar: "تم الاتصال بصديق غولف جديد" },
  "friend request": { fr: "Demande d'ami", es: "Solicitud de amistad", pt: "Pedido de amizade", ar: "طلب صداقة" },
  "friend request accepted": { fr: "Demande d'ami acceptée", es: "Solicitud de amistad aceptada", pt: "Pedido de amizade aceito", ar: "تم قبول طلب الصداقة" },
  "new pro coaching application": { fr: "Nouvelle candidature Coaching Pro", es: "Nueva solicitud de Coaching Pro", pt: "Nova candidatura Coaching Pro", ar: "طلب تدريب محترف جديد" },
  "pro affiliation confirmation needed": { fr: "Confirmation d'affiliation Pro requise", es: "Confirmación de afiliación Pro requerida", pt: "Confirmação de afiliação Pro necessária", ar: "مطلوب تأكيد انتماء المدرب للنادي" },
  "club confirmed resident pro": { fr: "Pro résident confirmé par le club", es: "Pro residente confirmado por el club", pt: "Pro residente confirmado pelo clube", ar: "أكد النادي المدرب المقيم" },
  "new payout request": { fr: "Nouvelle demande de versement", es: "Nueva solicitud de retiro", pt: "Nova solicitação de repasse", ar: "طلب سحب جديد" },
  "congratulations! your verified club pro application has been approved. you can now open coaching studio and accept bookings.": {
    fr: "Félicitations ! Votre candidature de Pro de club vérifié a été approuvée. Vous pouvez désormais ouvrir le Studio Coaching et accepter des réservations.",
    es: "¡Felicidades! Tu solicitud de Pro de club verificado ha sido aprobada. Ahora puedes abrir el Estudio de Coaching y aceptar reservas.",
    pt: "Parabéns! Sua candidatura de Pro de clube verificado foi aprovada. Agora você pode abrir o Estúdio de Coaching e aceitar reservas.",
    ar: "تهانينا! تمت الموافقة على طلبك كمدرب نادي معتمد. يمكنك الآن فتح استوديو التدريب وقبول الحجوزات.",
  },
  "congratulations! your verified club pro application has been approved. your player division has been upgraded to professional (pro.), and you can now open coaching studio and accept bookings.": {
    fr: "Félicitations ! Votre candidature de Pro de club vérifié a été approuvée. Votre division est passée en Professionnel (PRO.) et vous pouvez ouvrir le Studio Coaching.",
    es: "¡Felicidades! Tu solicitud de Pro de club verificado fue aprobada. Tu división pasó a Profesional (PRO.) y ya puedes abrir el Estudio de Coaching y aceptar reservas.",
    pt: "Parabéns! Sua candidatura de Pro de clube verificado foi aprovada. Sua divisão foi atualizada para Profissional (PRO.) e você já pode abrir o Estúdio de Coaching.",
    ar: "تهانينا! تمت الموافقة على طلبك كمدرب نادي معتمد، وتمت ترقية فئتك إلى محترف (PRO.) ويمكنك الآن فتح استوديو التدريب وقبول الحجوزات.",
  },
  // ── Chat Quick Reply Suggestions ──
  "ready for 18 holes tomorrow? ⛳": {
    fr: "Prêt pour 18 trous demain ? ⛳",
    es: "¿Listo para 18 hoyos mañana? ⛳",
    pt: "Pronto para 18 buracos amanhã? ⛳",
    ar: "هل أنت مستعد لـ 18 حفرة غداً؟ ⛳",
  },
  "what are the pin positions? 📍": {
    fr: "Quelles sont les positions des drapeaux ? 📍",
    es: "¿Cuáles son las posiciones de bandera? 📍",
    pt: "Quais são as posições das bandeiras? 📍",
    ar: "ما هي مواقع الأعلام اليوم؟ 📍",
  },
  "great playing with you! 👋": {
    fr: "Super partie avec toi ! 👋",
    es: "¡Gran partida contigo! 👋",
    pt: "Ótimo jogar com você! 👋",
    ar: "كان اللعب معك رائعاً! 👋",
  },
  "your confirmed profile change has been applied to your openclub golf profile.": {
    fr: "Votre modification de profil confirmée a été appliquée à votre compte Openclub Golf.",
    es: "Tu cambio de perfil confirmado se ha aplicado a tu perfil de Openclub Golf.",
    pt: "Sua alteração de perfil confirmada foi aplicada ao seu perfil Openclub Golf.",
    ar: "تم تطبيق التعديل المؤكد على ملفك الشخصي في Openclub Golf.",
  },
  "your confirmed profile change has been applied to your openclubos profile.": {
    fr: "Votre modification de profil confirmée a été appliquée à votre compte Openclub Golf.",
    es: "Tu cambio de perfil confirmado se ha aplicado a tu perfil de Openclub Golf.",
    pt: "Sua alteração de perfil confirmada foi aplicada ao seu perfil Openclub Golf.",
    ar: "تم تطبيق التعديل المؤكد على ملفك الشخصي في Openclub Golf.",
  },
  "18 holes": { fr: "18 trous", es: "18 hoyos", pt: "18 buracos", ar: "18 حفرة" },
  "front 9": { fr: "9 premiers", es: "Primeros 9", pt: "Primeiros 9", ar: "أول 9 حفر" },
  "back 9": { fr: "9 derniers", es: "Últimos 9", pt: "Últimos 9", ar: "آخر 9 حفر" },
  "yards": { fr: "Yards", es: "Yardas", pt: "Jardas", ar: "ياردة" },
  "metres": { fr: "Mètres", es: "Metros", pt: "Metros", ar: "متر" },
  "scorecard": { fr: "Carte de score", es: "Tarjeta", pt: "Cartão", ar: "بطاقة النتائج" },
  "handicap tracker": { fr: "Suivi du handicap", es: "Control de hándicap", pt: "Controle de handicap", ar: "تتبع الهانديكاب" },
  "my rounds": { fr: "Mes parties", es: "Mis rondas", pt: "Minhas rodadas", ar: "جولاتي" },

  // ── Pro Coaching ──
  "book a pro": { fr: "Réserver un Pro", es: "Reservar un Pro", pt: "Agendar um Pro", ar: "احجز مدرباً" },
  "my lessons": { fr: "Mes cours", es: "Mis clases", pt: "Minhas aulas", ar: "دروسي" },
  "pro coaching studio": { fr: "Studio Coaching Pro", es: "Estudio Pro Coaching", pt: "Estúdio Pro Coaching", ar: "استوديو التدريب المحترف" },
  "verified club pro": { fr: "PRO DE CLUB VÉRIFIÉ", es: "PRO DE CLUB VERIFICADO", pt: "PRO DE CLUBE VERIFICADO", ar: "مدرب نادي معتمد" },
  "book lesson": { fr: "Réserver le cours", es: "Reservar clase", pt: "Agendar aula", ar: "احجز الدرس" },
  "earnings": { fr: "Revenus", es: "Ganancias", pt: "Ganhos", ar: "الأرباح" },
  "payouts": { fr: "Paiements", es: "Pagos", pt: "Pagamentos", ar: "المدفوعات" },
  "availability": { fr: "Disponibilité", es: "Disponibilidad", pt: "Disponibilidade", ar: "الأوقات المتاحة" },
  "auto-fills or enter your account name": {
    fr: "Remplissage auto ou saisissez le nom du compte",
    es: "Se completa automáticamente o ingresa el titular",
    pt: "Preenchimento automático ou digite o titular",
    ar: "يُملأ تلقائياً أو أدخل اسم صاحب الحساب",
  },

  // ── Social & Profile Hub + All 9 Sub-Pages ──
  "golf identity": { fr: "IDENTITÉ GOLF", es: "IDENTIDAD DE GOLF", pt: "IDENTIDADE NO GOLFE", ar: "هوية الغولف" },
  "social & activity": { fr: "SOCIAL & ACTIVITÉ", es: "SOCIAL Y ACTIVIDAD", pt: "SOCIAL E ATIVIDADE", ar: "الأصدقاء والنشاط" },
  "preferences & security": { fr: "PRÉFÉRENCES & SÉCURITÉ", es: "PREFERENCIAS Y SEGURIDAD", pt: "PREFERÊNCIAS E SEGURANÇA", ar: "التفضيلات والأمان" },
  "personal details": { fr: "Informations personnelles", es: "Datos personales", pt: "Dados pessoais", ar: "البيانات الشخصية" },
  "handicap & rounds": { fr: "Handicap & Parties", es: "Hándicap y rondas", pt: "Handicap e rodadas", ar: "الهانديكاب والجولات" },
  "playing preferences": { fr: "Préférences de jeu", es: "Preferencias de juego", pt: "Preferências de jogo", ar: "تفضيلات اللعب" },
  "language & currency": { fr: "Langue & Devise", es: "Idioma y moneda", pt: "Idioma e moeda", ar: "اللغة والعملة" },
  "app language": { fr: "LANGUE DE L'APPLICATION", es: "IDIOMA DE LA APP", pt: "IDIOMA DO APP", ar: "لغة التطبيق" },
  "preferred currency": { fr: "DEVISE PRÉFÉRÉE", es: "MONEDA PREFERIDA", pt: "MOEDA PREFERIDA", ar: "العملة المفضلة" },
  "distance units": { fr: "UNITÉS DE DISTANCE", es: "UNIDADES DE DISTANCIA", pt: "UNIDADES DE DISTÂNCIA", ar: "وحدات المسافة" },
  "default holes": { fr: "TROUS PAR DÉFAUT", es: "HOYOS PREDETERMINADOS", pt: "BURACOS PADRÃO", ar: "الحفر الافتراضية" },
  "default round": { fr: "PARTIE PAR DÉFAUT", es: "RONDA PREDETERMINADA", pt: "RODADA PADRÃO", ar: "الجولة الافتراضية" },
  "preferred tee box": { fr: "DÉPART PRÉFÉRÉ", es: "TEE PREFERIDO", pt: "TEE PREFERIDO", ar: "نقطة الانطلاق المفضلة" },
  "default scoring format": { fr: "FORMAT DE SCORE PAR DÉFAUT", es: "FORMATO DE PUNTUACIÓN", pt: "FORMATO DE PONTUAÇÃO", ar: "نظام التسجيل الافتراضي" },
  "live conversion preview": { fr: "Aperçu de conversion en direct", es: "Vista previa de conversión", pt: "Prévia de conversão ao vivo", ar: "معاينة التحويل المباشر" },
  "save language & currency": { fr: "Enregistrer langue & devise", es: "Guardar idioma y moneda", pt: "Salvar idioma e moeda", ar: "حفظ اللغة والعملة" },
  "save preferences": { fr: "Enregistrer les préférences", es: "Guardar preferencias", pt: "Salvar preferências", ar: "حفظ التفضيلات" },
  "my friends & requests": { fr: "Mes amis & demandes", es: "Amigos y solicitudes", pt: "Amigos e convites", ar: "الأصدقاء والطلبات" },
  "my rounds & bookings": { fr: "Mes parties & réservations", es: "Mis rondas y reservas", pt: "Minhas rodadas e reservas", ar: "جولاتي وحجوزاتي" },
  "saved tournaments": { fr: "Tournois enregistrés", es: "Torneos guardados", pt: "Torneios salvos", ar: "البطولات المحفوظة" },
  "apply for coaching mode": { fr: "Devenir Coach Pro", es: "Solicitar modo Coach", pt: "Solicitar modo Coach", ar: "التقديم كمدرب محترف" },
  "password & security": { fr: "Mot de passe & sécurité", es: "Contraseña y seguridad", pt: "Senha e segurança", ar: "كلمة المرور والأمان" },
  "privacy & data": { fr: "Confidentialité & données", es: "Privacidad y datos", pt: "Privacidade e dados", ar: "الخصوصية والبيانات" },
  "help & support": { fr: "Aide & support", es: "Ayuda y soporte", pt: "Ajuda e suporte", ar: "المساعدة والدعم" },
  "legal & terms": { fr: "Mentions légales", es: "Legal y términos", pt: "Termos legais", ar: "الشروط القانونية" },
  "delete account": { fr: "Supprimer le compte", es: "Eliminar cuenta", pt: "Excluir conta", ar: "حذف الحساب" },
  "sign out": { fr: "Se déconnecter", es: "Cerrar sesión", pt: "Sair", ar: "تسجيل الخروج" },
  "my friends": { fr: "Mes amis", es: "Mis amigos", pt: "Meus amigos", ar: "أصدقائي" },
  "add friends": { fr: "Ajouter des amis", es: "Añadir amigos", pt: "Adicionar amigos", ar: "إضافة أصدقاء" },
  "sync contacts": { fr: "Synchroniser les contacts", es: "Sincronizar contactos", pt: "Sincronizar contatos", ar: "مزامنة جهات الاتصال" },
  "messages": { fr: "Messages", es: "Mensajes", pt: "Mensagens", ar: "الرسائل" },

  // ── Profile Hub Subtitles, Descriptions & Placeholders ──
  "search profile, handicap, security, club...": {
    fr: "Rechercher profil, handicap, sécurité, club...",
    es: "Buscar perfil, hándicap, seguridad, club...",
    pt: "Pesquisar perfil, handicap, segurança, clube...",
    ar: "ابحث في الملف، الهانديكاب، الأمان، النادي...",
  },
  "name, photo, dob, phone & location": {
    fr: "Nom, photo, date de naissance, téléphone et lieu",
    es: "Nombre, foto, fecha de nacimiento, teléfono y ubicación",
    pt: "Nome, foto, data de nascimento, telefone e local",
    ar: "الاسم، الصورة، تاريخ الميلاد، الهاتف والموقع",
  },
  "verified whs index, scoring history & trend": {
    fr: "Index WHS vérifié, historique des scores et tendance",
    es: "Índice WHS verificado, historial y tendencia",
    pt: "Índice WHS verificado, histórico e tendência",
    ar: "مؤشر WHS المعتمد، سجل النتائج والاتجاه",
  },
  "golf companions & pending invites": {
    fr: "Partenaires de golf et invitations en attente",
    es: "Compañeros de golf e invitaciones pendientes",
    pt: "Companheiros de golfe e convites pendentes",
    ar: "رفقاء الغولف والدعوات المعلقة",
  },
  "tournaments, group games & pro lessons": {
    fr: "Tournois, parties de groupe et cours pro",
    es: "Torneos, partidas de grupo y clases pro",
    pt: "Torneios, jogos em grupo e aulas pro",
    ar: "البطولات، المباريات الجماعية ودروس المحترفين",
  },
  "view your bookmarked tournaments": {
    fr: "Voir vos tournois enregistrés",
    es: "Ver tus torneos guardados",
    pt: "Ver seus torneios salvos",
    ar: "عرض البطولات المحفوظة",
  },
  "apply to become a verified club pro": {
    fr: "Postuler pour devenir Pro de club vérifié",
    es: "Solicitar ser Pro de club verificado",
    pt: "Candidatar-se para ser Pro verificado",
    ar: "قدّم لتصبح مدرب نادي معتمد",
  },
  "manage coaching services, availability & payouts": {
    fr: "Gérer vos cours, disponibilités et paiements",
    es: "Gestionar clases, disponibilidad y pagos",
    pt: "Gerenciar aulas, disponibilidade e pagamentos",
    ar: "إدارة خدمات التدريب والأوقات والمدفوعات",
  },
  "change password & active sessions": {
    fr: "Changer le mot de passe et les sessions actives",
    es: "Cambiar contraseña y sesiones activas",
    pt: "Alterar senha e sessões ativas",
    ar: "تغيير كلمة المرور والجلسات النشطة",
  },
  "scorecard visibility & friend requests": {
    fr: "Visibilité des scores et demandes d'amis",
    es: "Visibilidad de tarjetas y solicitudes de amistad",
    pt: "Visibilidade do cartão e pedidos de amizade",
    ar: "خصوصية بطاقة النتائج وطلبات الصداقة",
  },
  "faqs, report a bug & contact support": {
    fr: "FAQ, signaler un bug et contacter le support",
    es: "Preguntas frecuentes, reportar error y soporte",
    pt: "Perguntas frequentes, relatar erro e suporte",
    ar: "الأسئلة الشائعة، الإبلاغ عن مشكلة والدعم",
  },
  "terms of service & privacy policy": {
    fr: "Conditions d'utilisation et politique de confidentialité",
    es: "Términos de servicio y política de privacidad",
    pt: "Termos de serviço e política de privacidade",
    ar: "شروط الخدمة وسياسة الخصوصية",
  },
  "permanently remove your account": {
    fr: "Supprimer définitivement votre compte",
    es: "Eliminar tu cuenta permanentemente",
    pt: "Remover sua conta permanentemente",
    ar: "حذف حسابك نهائياً",
  },
  "choose the language you prefer across openclub golf. saved to your account so it restores on any device.": {
    fr: "Choisissez votre langue préférée sur Openclub Golf. Enregistrée sur votre compte pour tous vos appareils.",
    es: "Elige tu idioma preferido en Openclub Golf. Se guarda en tu cuenta para restaurarse en cualquier dispositivo.",
    pt: "Escolha seu idioma preferido no Openclub Golf. Salvo na sua conta para qualquer dispositivo.",
    ar: "اختر لغتك المفضلة في Openclub Golf. يتم حفظها في حسابك لاستعادتها على أي جهاز.",
  },
  "tournament entry fees and pro coaching prices automatically display in your selected currency using live exchange rates.": {
    fr: "Les frais de tournoi et les tarifs des cours s'affichent automatiquement dans votre devise avec les taux en direct.",
    es: "Las cuotas de torneos y precios de clases se muestran automáticamente en tu moneda con tasas en vivo.",
    pt: "As taxas de torneios e preços de aulas são exibidos automaticamente na sua moeda com taxas ao vivo.",
    ar: "تُعرض رسوم البطولات وأسعار التدريب تلقائياً بعملتك المختارة وفق أسعار الصرف المباشرة.",
  },
  "checkout always shows the exact organizer billing currency alongside your converted estimate.": {
    fr: "Le paiement affiche toujours la devise exacte de l'organisateur à côté de votre estimation convertie.",
    es: "El pago siempre muestra la moneda exacta del organizador junto a tu estimación convertida.",
    pt: "O pagamento sempre mostra a moeda exata do organizador junto à estimativa convertida.",
    ar: "يعرض الدفع دائماً عملة المنظم الدقيقة إلى جانب القيمة التقديرية المحوّلة.",
  },
  "enter your password": { fr: "Entrez votre mot de passe", es: "Ingresa tu contraseña", pt: "Digite sua senha", ar: "أدخل كلمة المرور" },
  "search your club": { fr: "Rechercher votre club", es: "Busca tu club", pt: "Procure seu clube", ar: "ابحث عن ناديك" },
  "search tournaments...": { fr: "Rechercher des tournois...", es: "Buscar torneos...", pt: "Pesquisar torneios...", ar: "ابحث عن البطولات..." },
  "re-enter your password": { fr: "Confirmez votre mot de passe", es: "Vuelve a escribir tu contraseña", pt: "Digite sua senha novamente", ar: "أعد إدخال كلمة المرور" },
  "create a password": { fr: "Créez un mot de passe", es: "Crea una contraseña", pt: "Crie uma senha", ar: "أنشئ كلمة مرور" },
  "get a reminder before you play": { fr: "Recevez un rappel avant de jouer", es: "Recibe un recordatorio antes de jugar", pt: "Receba um lembrete antes de jogar", ar: "احصل على تذكير قبل اللعب" },
  "follow friends and the leaderboard": { fr: "Suivez vos amis et le classement", es: "Sigue a tus amigos y la clasificación", pt: "Acompanhe amigos e o placar", ar: "تابع أصدقاءك ولوحة النتائج" },
  "shown on the leaderboard · auto-resized": { fr: "Affiché sur le classement · Redimensionné", es: "Visible en la clasificación · Autoajustado", pt: "Exibido no placar · Redimensionado", ar: "يظهر في لوحة النتائج · تعديل تلقائي" },
  "no tournaments found": { fr: "Aucun tournoi trouvé", es: "No se encontraron torneos", pt: "Nenhum torneio encontrado", ar: "لم يتم العثور على بطولات" },
  "no saved tournaments yet": { fr: "Aucun tournoi enregistré", es: "Aún no hay torneos guardados", pt: "Nenhum torneio salvo ainda", ar: "لا توجد بطولات محفوظة بعد" },
  "host a group game": { fr: "Organiser une partie de groupe", es: "Crear una partida de grupo", pt: "Criar um jogo em grupo", ar: "استضافة مباراة جماعية" },
  "join with code": { fr: "Avec code", es: "Con código", pt: "Com código", ar: "بكود" },
  "play a casual round": { fr: "Jouer une partie amicale", es: "Jugar ronda amistosa", pt: "Jogar rodada amistosa", ar: "العب جولة ودية" },
  "live now": { fr: "EN DIRECT", es: "EN VIVO", pt: "AO VIVO", ar: "مباشر الآن" },
  "pro-am tour": { fr: "Tour Pro-Am", es: "Tour Pro-Am", pt: "Tour Pro-Am", ar: "جولة برو-أم" },
  "pros only": { fr: "Pros uniquement", es: "Solo Pros", pt: "Apenas Pros", ar: "محترفون فقط" },
  "open": { fr: "Ouvert", es: "Abierto", pt: "Aberto", ar: "مفتوح" },
  "closed": { fr: "Fermé", es: "Cerrado", pt: "Encerrado", ar: "مغلق" },

  // ── Common Buttons & Actions ──
  "save": { fr: "Enregistrer", es: "Guardar", pt: "Salvar", ar: "حفظ" },
  "save changes": { fr: "Enregistrer", es: "Guardar", pt: "Salvar", ar: "حفظ" },
  "saving...": { fr: "Enregistrement...", es: "Guardando...", pt: "Salvando...", ar: "جاري الحفظ..." },
  "cancel": { fr: "Annuler", es: "Cancelar", pt: "Cancelar", ar: "إلغاء" },
  "confirm": { fr: "Confirmer", es: "Confirmar", pt: "Confirmar", ar: "تأكيد" },
  "close": { fr: "Fermer", es: "Cerrar", pt: "Fechar", ar: "إغلاق" },
  "back": { fr: "Retour", es: "Atrás", pt: "Voltar", ar: "رجوع" },
  "done": { fr: "Terminé", es: "Listo", pt: "Concluído", ar: "تم" },
  "search": { fr: "Rechercher", es: "Buscar", pt: "Pesquisar", ar: "بحث" },
  "share": { fr: "Partager", es: "Compartir", pt: "Compartilhar", ar: "مشاركة" },
  "loading...": { fr: "Chargement...", es: "Cargando...", pt: "Carregando...", ar: "جاري التحميل..." },
};

const originalTextMap = new WeakMap<Text, string>();
const lastAppliedTextMap = new WeakMap<Text, string>();
const originalPlaceholderMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>();
const lastAppliedPlaceholderMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>();
const loadedPacks: Partial<Record<Exclude<SupportedLanguageCode, "en">, Record<string, string>>> = {};

async function loadLanguagePack(
  lang: Exclude<SupportedLanguageCode, "en">,
): Promise<Record<string, string>> {
  if (loadedPacks[lang]) return loadedPacks[lang]!;
  let pack: Record<string, string> = {};
  if (lang === "fr") {
    const mod = await import("../_lib/translations/fr");
    pack = mod.FR_EXTRA_PHRASES || {};
  } else if (lang === "es") {
    const mod = await import("../_lib/translations/es");
    pack = mod.ES_EXTRA_PHRASES || {};
  } else if (lang === "pt") {
    const mod = await import("../_lib/translations/pt");
    pack = mod.PT_EXTRA_PHRASES || {};
  } else if (lang === "ar") {
    const mod = await import("../_lib/translations/ar");
    pack = mod.AR_EXTRA_PHRASES || {};
  }
  loadedPacks[lang] = pack;
  return pack;
}

const MONTH_NAMES: Record<Exclude<SupportedLanguageCode, "en">, Record<string, string>> = {
  fr: {
    january: "janvier", february: "février", march: "mars", april: "avril", may: "mai", june: "juin",
    july: "juillet", august: "août", september: "septembre", october: "octobre", november: "novembre", december: "décembre",
    jan: "janv.", feb: "févr.", mar: "mars", apr: "avr.", jun: "juin",
    jul: "juil.", aug: "août", sep: "sept.", oct: "oct.", nov: "nov.", dec: "déc.",
  },
  es: {
    january: "enero", february: "febrero", march: "marzo", april: "abril", may: "mayo", june: "junio",
    july: "julio", august: "agosto", september: "septiembre", october: "octubre", november: "noviembre", december: "diciembre",
    jan: "ene.", feb: "feb.", mar: "mar.", apr: "abr.", jun: "jun.",
    jul: "jul.", aug: "ago.", sep: "sep.", oct: "oct.", nov: "nov.", dec: "dic.",
  },
  pt: {
    january: "janeiro", february: "fevereiro", march: "março", april: "abril", may: "maio", june: "junho",
    july: "julho", august: "agosto", september: "setembro", october: "outubro", november: "novembro", december: "dezembro",
    jan: "jan.", feb: "fev.", mar: "mar.", apr: "abr.", jun: "jun.",
    jul: "jul.", aug: "ago.", sep: "set.", oct: "out.", nov: "nov.", dec: "dez.",
  },
  ar: {
    january: "يناير", february: "فبراير", march: "مارس", april: "أبريل", may: "مايو", june: "يونيو",
    july: "يوليو", august: "أغسطس", september: "سبتمبر", october: "أكتوبر", november: "نوفمبر", december: "ديسمبر",
    jan: "يناير", feb: "فبراير", mar: "مارس", apr: "أبريل", jun: "يونيو",
    jul: "يوليو", aug: "أغسطس", sep: "سبتمبر", oct: "أكتوبر", nov: "نوفمبر", dec: "ديسمبر",
  },
};

const WEEKDAY_NAMES: Record<Exclude<SupportedLanguageCode, "en">, Record<string, string>> = {
  fr: {
    monday: "lundi", tuesday: "mardi", wednesday: "mercredi", thursday: "jeudi", friday: "vendredi", saturday: "samedi", sunday: "dimanche",
    mon: "lun.", tue: "mar.", wed: "mer.", thu: "jeu.", fri: "ven.", sat: "sam.", sun: "dim.",
  },
  es: {
    monday: "lunes", tuesday: "martes", wednesday: "miércoles", thursday: "jueves", friday: "viernes", saturday: "sábado", sunday: "domingo",
    mon: "lun.", tue: "mar.", wed: "mié.", thu: "jue.", fri: "vie.", sat: "sáb.", sun: "dom.",
  },
  pt: {
    monday: "segunda-feira", tuesday: "terça-feira", wednesday: "quarta-feira", thursday: "quinta-feira", friday: "sexta-feira", saturday: "sábado", sunday: "domingo",
    mon: "seg.", tue: "ter.", wed: "qua.", thu: "qui.", fri: "sex.", sat: "sáb.", sun: "dom.",
  },
  ar: {
    monday: "الإثنين", tuesday: "الثلاثاء", wednesday: "الأربعاء", thursday: "الخميس", friday: "الجمعة", saturday: "السبت", sunday: "الأحد",
    mon: "الإثنين", tue: "الثلاثاء", wed: "الأربعاء", thu: "الخميس", fri: "الجمعة", sat: "السبت", sun: "الأحد",
  },
};

const DATE_WORD_REGEX =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/gi;

function translateDateString(trimmed: string, lang: Exclude<SupportedLanguageCode, "en">): string | null {
  // Only run on strings that look like dates/months/weekdays (standalone month/weekday including UPPERCASE like "FEB", or paired with day/year/time)
  const hasDateContext =
    /^(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/i.test(
      trimmed,
    ) ||
    (/\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/i.test(
      trimmed,
    ) &&
      /\d/.test(trimmed));
  if (!hasDateContext) return null;

  let changed = false;
  const out = trimmed.replace(DATE_WORD_REGEX, (match) => {
    const low = match.toLowerCase();
    const mapped = MONTH_NAMES[lang][low] || WEEKDAY_NAMES[lang][low];
    if (!mapped) return match;
    changed = true;
    // Preserve ALL-CAPS (e.g. "FEB" -> "FÉVR.") or Capitalized ("Feb" -> "Févr.")
    if (lang !== "ar" && match === match.toUpperCase() && match.length > 1) {
      return mapped.toUpperCase();
    }
    if (lang !== "ar" && match[0] === match[0].toUpperCase()) {
      return mapped[0].toUpperCase() + mapped.slice(1);
    }
    return mapped;
  });
  return changed ? out : null;
}

function translateDynamicPattern(trimmed: string, lang: Exclude<SupportedLanguageCode, "en">): string | null {
  // 0. Greetings: "Good morning/afternoon/evening[, Name]"
  const greetM = trimmed.match(/^good\s+(morning|afternoon|evening)([,!\s]*)(.*)$/i);
  if (greetM) {
    const part = greetM[1].toLowerCase();
    const rest = greetM[3].trim();
    const base =
      part === "morning"
        ? { fr: "Bonjour", es: "Buenos días", pt: "Bom dia", ar: "صباح الخير" }[lang]
        : part === "afternoon"
          ? { fr: "Bon après-midi", es: "Buenas tardes", pt: "Boa tarde", ar: "مساء الخير" }[lang]
          : { fr: "Bonsoir", es: "Buenas noches", pt: "Boa noite", ar: "مساء الخير" }[lang];
    if (!rest) return base;
    return lang === "ar" ? `${base}، ${rest}` : `${base}, ${rest}`;
  }

  // 1. "X of Y rounds to establish" / "X of Y rounds"
  const establishM = trimmed.match(/^(\d+)\s+of\s+(\d+)\s+rounds\s+to\s+establish$/i);
  if (establishM) {
    const [, a, b] = establishM;
    if (lang === "fr") return `${a} sur ${b} parties pour établir`;
    if (lang === "es") return `${a} de ${b} rondas para establecer`;
    if (lang === "pt") return `${a} de ${b} rodadas para estabelecer`;
    if (lang === "ar") return `${a} من ${b} جولات لتحديد المؤشر`;
  }
  const roundsOfM = trimmed.match(/^(\d+)\s+of\s+(\d+)\s+rounds$/i);
  if (roundsOfM) {
    const [, a, b] = roundsOfM;
    if (lang === "fr") return `${a} sur ${b} parties`;
    if (lang === "es") return `${a} de ${b} rondas`;
    if (lang === "pt") return `${a} de ${b} rodadas`;
    if (lang === "ar") return `${a} من ${b} جولات`;
  }

  // 2. "Showing X of Y[+] [label]" / "Showing X players/tournaments" / "All X" / "X of Y" / "Updated HH:MM"
  const showingM = trimmed.match(/^showing\s+([\d–-]+)\s+of\s+(\d+\+?)(.*)$/i);
  if (showingM) {
    const [, a, b, tail] = showingM;
    const cleanTail = tail.trim();
    const translatedTail = cleanTail
      ? RAW_PHRASES[cleanTail.toLowerCase()]?.[lang] || loadedPacks[lang]?.[cleanTail.toLowerCase()] || cleanTail
      : "";
    const suffix = translatedTail ? ` ${translatedTail}` : "";
    if (lang === "fr") return `Affichage de ${a} sur ${b}${suffix}`;
    if (lang === "es") return `Mostrando ${a} de ${b}${suffix}`;
    if (lang === "pt") return `Mostrando ${a} de ${b}${suffix}`;
    if (lang === "ar") return `عرض ${a} من ${b}${suffix}`;
  }
  const showingCountM = trimmed.match(/^showing\s+(\d+)\s+(players?|tournaments?)$/i);
  if (showingCountM) {
    const [, n, noun] = showingCountM;
    const isTour = noun.toLowerCase().startsWith("tour");
    const isOne = n === "1";
    if (isTour) {
      if (lang === "fr") return `${n} ${isOne ? "tournoi affiché" : "tournois affichés"}`;
      if (lang === "es") return `Mostrando ${n} ${isOne ? "torneo" : "torneos"}`;
      if (lang === "pt") return `Mostrando ${n} ${isOne ? "torneio" : "torneios"}`;
      if (lang === "ar") return `عرض ${n} ${isOne ? "بطولة" : "بطولات"}`;
    }
    if (lang === "fr") return `${n} ${isOne ? "joueur" : "joueurs"}`;
    if (lang === "es") return `Mostrando ${n} ${isOne ? "jugador" : "jugadores"}`;
    if (lang === "pt") return `Mostrando ${n} ${isOne ? "jogador" : "jogadores"}`;
    if (lang === "ar") return `عرض ${n} ${isOne ? "لاعب" : "لاعبين"}`;
  }
  const allCountM = trimmed.match(/^all\s+(\d+)$/i);
  if (allCountM) {
    const [, n] = allCountM;
    if (lang === "fr") return `Tous (${n})`;
    if (lang === "es") return `Todos (${n})`;
    if (lang === "pt") return `Todos (${n})`;
    if (lang === "ar") return `الكل (${n})`;
  }
  const xOfYM = trimmed.match(/^(\d+)\s+of\s+(\d+)$/i);
  if (xOfYM) {
    const [, a, b] = xOfYM;
    if (lang === "fr") return `${a} sur ${b}`;
    if (lang === "es") return `${a} de ${b}`;
    if (lang === "pt") return `${a} de ${b}`;
    if (lang === "ar") return `${a} من ${b}`;
  }
  const updatedM = trimmed.match(/^updated\s+(.+)$/i);
  if (updatedM) {
    const [, t] = updatedM;
    if (lang === "fr") return `Mis à jour ${t}`;
    if (lang === "es") return `Actualizado ${t}`;
    if (lang === "pt") return `Atualizado ${t}`;
    if (lang === "ar") return `محدّث ${t}`;
  }
  const steadyM = trimmed.match(/^steady\s+over\s+(.+)$/i);
  if (steadyM) {
    const [, tf] = steadyM;
    const tTf = RAW_PHRASES[tf.toLowerCase()]?.[lang] || loadedPacks[lang]?.[tf.toLowerCase()] || tf;
    if (lang === "fr") return `Stable sur ${tTf}`;
    if (lang === "es") return `Estable en ${tTf}`;
    if (lang === "pt") return `Estável em ${tTf}`;
    if (lang === "ar") return `مستقر خلال ${tTf}`;
  }

  // 3. Leaderboard round tabs & hints
  const rTabM = trimmed.match(/^R(\d+)$/);
  if (rTabM) {
    const [, n] = rTabM;
    if (lang === "fr") return `T${n}`;
    if (lang === "es") return `R${n}`;
    if (lang === "pt") return `R${n}`;
    if (lang === "ar") return `ج${n}`;
  }
  const liveStandingsM = trimmed.match(
    /^live\s+round\s+(\d+)\s+standings\.\s*tap\s+any\s+player\s+to\s+inspect\s+their\s+(\d+)-hole\s+scores\.?$/i,
  );
  if (liveStandingsM) {
    const [, r, h] = liveStandingsM;
    if (lang === "fr") return `Classement en direct — Tour ${r}. Appuyez sur un joueur pour voir ses scores sur ${h} trous.`;
    if (lang === "es") return `Clasificación en vivo — Ronda ${r}. Toca un jugador para ver sus puntuaciones de ${h} hoyos.`;
    if (lang === "pt") return `Classificação ao vivo — Rodada ${r}. Toque em um jogador para ver seus resultados de ${h} buracos.`;
    if (lang === "ar") return `ترتيب الجولة ${r} المباشر. اضغط على أي لاعب لعرض نتائجه في ${h} حفرة.`;
  }
  const completeStandingsM = trimmed.match(
    /^round\s+(\d+)\s+is\s+complete\.\s*tap\s+any\s+player\s+to\s+view\s+all\s+(\d+)\s+hole\s+scores\.?$/i,
  );
  if (completeStandingsM) {
    const [, r, h] = completeStandingsM;
    if (lang === "fr") return `Le tour ${r} est terminé. Appuyez sur un joueur pour voir ses ${h} trous.`;
    if (lang === "es") return `La ronda ${r} ha finalizado. Toca un jugador para ver sus ${h} hoyos.`;
    if (lang === "pt") return `A rodada ${r} foi concluída. Toque em um jogador para ver os ${h} buracos.`;
    if (lang === "ar") return `اكتملت الجولة ${r}. اضغط على أي لاعب لعرض نتائج جميع الحفر الـ ${h}.`;
  }
  const unstartedStandingsM = trimmed.match(
    /^round\s+(\d+)\s+hasn't\s+started\s+yet\.\s*scores\s+appear\s+here\s+once\s+players\s+tee\s+off\.?$/i,
  );
  if (unstartedStandingsM) {
    const [, r] = unstartedStandingsM;
    if (lang === "fr") return `Le tour ${r} n'a pas encore commencé. Les scores apparaîtront dès le départ des joueurs.`;
    if (lang === "es") return `La ronda ${r} aún no ha comenzado. Las puntuaciones aparecerán cuando salgan los jugadores.`;
    if (lang === "pt") return `A rodada ${r} ainda não começou. Os resultados aparecerão assim que os jogadores saírem.`;
    if (lang === "ar") return `لم تبدأ الجولة ${r} بعد. ستظهر النتائج هنا فور انطلاق اللاعبين.`;
  }
  const genderCountM = trimmed.match(/^(all|men|ladies)\s*\((\d+)\)$/i);
  if (genderCountM) {
    const [, grp, cnt] = genderCountM;
    const g = grp.toLowerCase();
    const label =
      g === "all"
        ? { fr: "Tous", es: "Todos", pt: "Todos", ar: "الكل" }[lang]
        : g === "men"
          ? { fr: "Hommes", es: "Hombres", pt: "Masculino", ar: "الرجال" }[lang]
          : { fr: "Dames", es: "Damas", pt: "Feminino", ar: "السيدات" }[lang];
    return `${label} (${cnt})`;
  }
  const thruM = trimmed.match(/^thru\s+(\d+)$/i);
  if (thruM) {
    const [, n] = thruM;
    if (lang === "fr") return `Après ${n}`;
    if (lang === "es") return `Tras ${n}`;
    if (lang === "pt") return `Após ${n}`;
    if (lang === "ar") return `بعد ${n}`;
  }
  const roundLeaderM = trimmed.match(/^(?:(men's|ladies')\s+)?round\s+(\d+)\s+leader$/i);
  if (roundLeaderM) {
    const [, g, n] = roundLeaderM;
    const gp = g
      ? g.toLowerCase().startsWith("men")
        ? { fr: "HOMMES · ", es: "HOMBRES · ", pt: "MASCULINO · ", ar: "الرجال · " }[lang]
        : { fr: "DAMES · ", es: "DAMAS · ", pt: "FEMININO · ", ar: "السيدات · " }[lang]
      : "";
    if (lang === "fr") return `${gp}MENEUR TOUR ${n}`;
    if (lang === "es") return `${gp}LÍDER RONDA ${n}`;
    if (lang === "pt") return `${gp}LÍDER RODADA ${n}`;
    if (lang === "ar") return `${gp}متصدر الجولة ${n}`;
  }

  // 4. "Step X of Y"
  const stepM = trimmed.match(/^step\s+(\d+)\s+of\s+(\d+)$/i);
  if (stepM) {
    const [, a, b] = stepM;
    if (lang === "fr") return `Étape ${a} sur ${b}`;
    if (lang === "es") return `Paso ${a} de ${b}`;
    if (lang === "pt") return `Passo ${a} de ${b}`;
    if (lang === "ar") return `الخطوة ${a} من ${b}`;
  }
  // 5. "Hole X" / "Round X" / "Day X" / "Par X"
  const holeM = trimmed.match(/^hole\s+(\d+)$/i);
  if (holeM) {
    const [, n] = holeM;
    if (lang === "fr") return `Trou ${n}`;
    if (lang === "es") return `Hoyo ${n}`;
    if (lang === "pt") return `Buraco ${n}`;
    if (lang === "ar") return `الحفرة ${n}`;
  }
  const roundM = trimmed.match(/^round\s+(\d+)$/i);
  if (roundM) {
    const [, n] = roundM;
    if (lang === "fr") return `Tour ${n}`;
    if (lang === "es") return `Ronda ${n}`;
    if (lang === "pt") return `Rodada ${n}`;
    if (lang === "ar") return `الجولة ${n}`;
  }
  const dayM = trimmed.match(/^day\s+(\d+)$/i);
  if (dayM) {
    const [, n] = dayM;
    if (lang === "fr") return `Jour ${n}`;
    if (lang === "es") return `Día ${n}`;
    if (lang === "pt") return `Dia ${n}`;
    if (lang === "ar") return `اليوم ${n}`;
  }
  // 5b. Agenda: "Day X: Round Y" / "Day X: Final Round" / "Day X: Opening Round"
  const dayRoundM = trimmed.match(/^day\s+(\d+):\s*(round\s+(\d+)|final\s+round|opening\s+round)$/i);
  if (dayRoundM) {
    const [, d, rhs, rNum] = dayRoundM;
    const rhsLow = rhs.toLowerCase();
    if (rhsLow.startsWith("final")) {
      if (lang === "fr") return `Jour ${d} : Tour final`;
      if (lang === "es") return `Día ${d}: Ronda final`;
      if (lang === "pt") return `Dia ${d}: Rodada final`;
      if (lang === "ar") return `اليوم ${d}: الجولة النهائية`;
    }
    if (rhsLow.startsWith("opening")) {
      if (lang === "fr") return `Jour ${d} : Tour d'ouverture`;
      if (lang === "es") return `Día ${d}: Ronda de apertura`;
      if (lang === "pt") return `Dia ${d}: Rodada de abertura`;
      if (lang === "ar") return `اليوم ${d}: الجولة الافتتاحية`;
    }
    if (lang === "fr") return `Jour ${d} : Tour ${rNum}`;
    if (lang === "es") return `Día ${d}: Ronda ${rNum}`;
    if (lang === "pt") return `Dia ${d}: Rodada ${rNum}`;
    if (lang === "ar") return `اليوم ${d}: الجولة ${rNum}`;
  }
  // 5c. "7:00 AM (10m intervals)" / "TEE TIMES · 7:00 AM (10m intervals)"
  const intervalM = trimmed.match(/^(.+?)\s*\((\d+)m\s+intervals?\)$/i);
  if (intervalM) {
    const [, left, mins] = intervalM;
    const tLeft = translateSingleSegment(left.trim(), lang) || left.trim();
    if (lang === "fr") return `${tLeft} (intervalles de ${mins} min)`;
    if (lang === "es") return `${tLeft} (intervalos de ${mins} min)`;
    if (lang === "pt") return `${tLeft} (intervalos de ${mins} min)`;
    if (lang === "ar") return `${tLeft} (كل ${mins} د)`;
  }
  // 5d. "X Days" / "1 Day" / "X days left" / "1 day left" / "Save X%"
  const daysLeftM = trimmed.match(/^(\d+)\s+days?\s+left$/i);
  if (daysLeftM) {
    const [, n] = daysLeftM;
    const isOne = n === "1";
    if (lang === "fr") return `${n} ${isOne ? "jour restant" : "jours restants"}`;
    if (lang === "es") return `${n} ${isOne ? "día restante" : "días restantes"}`;
    if (lang === "pt") return `${n} ${isOne ? "dia restante" : "dias restantes"}`;
    if (lang === "ar") return `متبقي ${n} ${isOne ? "يوم" : "أيام"}`;
  }
  const savePctM = trimmed.match(/^save\s+(\d+)%$/i);
  if (savePctM) {
    const [, pct] = savePctM;
    if (lang === "fr") return `Économisez ${pct} %`;
    if (lang === "es") return `Ahorra ${pct}%`;
    if (lang === "pt") return `Economize ${pct}%`;
    if (lang === "ar") return `وفّر ${pct}%`;
  }
  const daysCountM = trimmed.match(/^(\d+)\s+days?$/i);
  if (daysCountM) {
    const [, n] = daysCountM;
    const isOne = n === "1";
    if (lang === "fr") return `${n} ${isOne ? "jour" : "jours"}`;
    if (lang === "es") return `${n} ${isOne ? "día" : "días"}`;
    if (lang === "pt") return `${n} ${isOne ? "dia" : "dias"}`;
    if (lang === "ar") return `${n} ${isOne ? "يوم" : "أيام"}`;
  }
  // 5e. "From <price>"
  const fromPriceM = trimmed.match(/^from\s+(.+)$/i);
  if (fromPriceM) {
    const [, amt] = fromPriceM;
    if (lang === "fr") return `Dès ${amt}`;
    if (lang === "es") return `Desde ${amt}`;
    if (lang === "pt") return `A partir de ${amt}`;
    if (lang === "ar") return `ابتداءً من ${amt}`;
  }
  // 5f. "Yearly (AED262.90)" / "Monthly (...)" / "Mid-Yearly (...)"
  const planParenM = trimmed.match(/^(yearly|monthly|mid-yearly)\s*\((.+)\)$/i);
  if (planParenM) {
    const [, p, price] = planParenM;
    const pl = p.toLowerCase();
    const label =
      pl === "yearly"
        ? { fr: "Annuel", es: "Anual", pt: "Anual", ar: "سنوي" }[lang]
        : pl === "mid-yearly"
          ? { fr: "Semestriel", es: "Semestral", pt: "Semestral", ar: "نصف سنوي" }[lang]
          : { fr: "Mensuel", es: "Mensual", pt: "Mensal", ar: "شهري" }[lang];
    return `${label} (${price})`;
  }
  // 5g. "[Monthly|Mid-Yearly|Yearly] · Valid through <date>" or "Valid through <date>"
  const planValidThruM = trimmed.match(
    /^(monthly|mid-yearly|yearly)\s*[·•-]\s*valid\s+through\s+(.+)$/i,
  );
  if (planValidThruM) {
    const [, rawTier, rawDate] = planValidThruM;
    const tierKey = rawTier.toLowerCase();
    const tierMap: Record<string, Record<Exclude<SupportedLanguageCode, "en">, string>> = {
      monthly: { fr: "Mensuel", es: "Mensual", pt: "Mensal", ar: "شهري" },
      "mid-yearly": { fr: "Semestriel", es: "Semestral", pt: "Semestral", ar: "نصف سنوي" },
      yearly: { fr: "Annuel", es: "Anual", pt: "Anual", ar: "سنوي" },
    };
    const tTier = tierMap[tierKey]?.[lang] || rawTier;
    const cleanDate = rawDate.trim().replace(/\b([A-Za-z]{3})\./g, "$1");
    const tDate = translateDateString(cleanDate, lang) || cleanDate;
    if (lang === "fr") return `${tTier} · Valable jusqu'au ${tDate}`;
    if (lang === "es") return `${tTier} · Válido hasta ${tDate}`;
    if (lang === "pt") return `${tTier} · Válido até ${tDate}`;
    if (lang === "ar") return `${tTier} · سارية حتى ${tDate}`;
  }
  const validThruM = trimmed.match(/^valid\s+through\s+(.+)$/i);
  if (validThruM) {
    const [, rawDate] = validThruM;
    const cleanDate = rawDate.trim().replace(/\b([A-Za-z]{3})\./g, "$1");
    const tDate = translateDateString(cleanDate, lang) || cleanDate;
    if (lang === "fr") return `Valable jusqu'au ${tDate}`;
    if (lang === "es") return `Válido hasta el ${tDate}`;
    if (lang === "pt") return `Válido até ${tDate}`;
    if (lang === "ar") return `صالح حتى ${tDate}`;
  }
  // 6. "X Holes", "X Players", "X mins", "X hrs", "X days", "X spots left", "+X more", "Rated X/5"
  const holesM = trimmed.match(/^(\d+)\s+holes$/i);
  if (holesM) {
    const [, n] = holesM;
    if (lang === "fr") return `${n} trous`;
    if (lang === "es") return `${n} hoyos`;
    if (lang === "pt") return `${n} buracos`;
    if (lang === "ar") return `${n} حفرة`;
  }
  const playersM = trimmed.match(/^(\d+)\s+players?$/i);
  if (playersM) {
    const [, n] = playersM;
    const isOne = n === "1";
    if (lang === "fr") return `${n} ${isOne ? "joueur" : "joueurs"}`;
    if (lang === "es") return `${n} ${isOne ? "jugador" : "jugadores"}`;
    if (lang === "pt") return `${n} ${isOne ? "jogador" : "jogadores"}`;
    if (lang === "ar") return `${n} ${isOne ? "لاعب" : "لاعبين"}`;
  }
  const minsM = trimmed.match(/^(\d+)\s+mins?(?:utes?)?$/i);
  if (minsM) {
    const [, n] = minsM;
    if (lang === "fr") return `${n} min`;
    if (lang === "es") return `${n} min`;
    if (lang === "pt") return `${n} min`;
    if (lang === "ar") return `${n} دقيقة`;
  }
  const spotsLeftM = trimmed.match(/^(\d+)\s+spots?\s+left$/i);
  if (spotsLeftM) {
    const [, n] = spotsLeftM;
    const isOne = n === "1";
    if (lang === "fr") return `${n} ${isOne ? "place restante" : "places restantes"}`;
    if (lang === "es") return `${n} ${isOne ? "plaza disponible" : "plazas disponibles"}`;
    if (lang === "pt") return `${n} ${isOne ? "vaga restante" : "vagas restantes"}`;
    if (lang === "ar") return `متبقي ${n} ${isOne ? "مقعد" : "مقاعد"}`;
  }
  const moreM = trimmed.match(/^\+?(\d+)\s+(?:more|plus)$/i);
  if (moreM) {
    const [, n] = moreM;
    const hasPlus = trimmed.startsWith("+");
    if (lang === "fr") return hasPlus ? `+${n} de plus` : `${n} de plus`;
    if (lang === "es") return hasPlus ? `+${n} más` : `${n} más`;
    if (lang === "pt") return hasPlus ? `+${n} mais` : `${n} mais`;
    if (lang === "ar") return hasPlus ? `+${n} المزيد` : `${n} إضافي`;
  }
  const ratedM = trimmed.match(/^rated\s+([\d.]+)\/5$/i);
  if (ratedM) {
    const [, r] = ratedM;
    if (lang === "fr") return `Noté ${r}/5`;
    if (lang === "es") return `Calificado ${r}/5`;
    if (lang === "pt") return `Avaliado ${r}/5`;
    if (lang === "ar") return `التقييم ${r}/5`;
  }
  const agoM = trimmed.match(/^(\d+)\s*(m|min|mins|h|hr|hrs|d|day|days|w|wk|wks)\s+ago$/i);
  if (agoM) {
    const [, n, u] = agoM;
    const ul = u.toLowerCase();
    if (ul.startsWith("m")) {
      if (lang === "fr") return `il y a ${n} min`;
      if (lang === "es") return `hace ${n} min`;
      if (lang === "pt") return `há ${n} min`;
      if (lang === "ar") return `منذ ${n} د`;
    }
    if (ul.startsWith("h")) {
      if (lang === "fr") return `il y a ${n} h`;
      if (lang === "es") return `hace ${n} h`;
      if (lang === "pt") return `há ${n} h`;
      if (lang === "ar") return `منذ ${n} س`;
    }
    if (ul.startsWith("d")) {
      if (lang === "fr") return `il y a ${n} j`;
      if (lang === "es") return `hace ${n} d`;
      if (lang === "pt") return `há ${n} d`;
      if (lang === "ar") return `منذ ${n} يوم`;
    }
    if (lang === "fr") return `il y a ${n} sem`;
    if (lang === "es") return `hace ${n} sem`;
    if (lang === "pt") return `há ${n} sem`;
    if (lang === "ar") return `منذ ${n} أسبوع`;
  }
  const maxM = trimmed.match(/^max:\s*(.+)$/i);
  if (maxM) {
    const [, val] = maxM;
    if (lang === "fr") return `Max : ${val}`;
    if (lang === "es") return `Máx: ${val}`;
    if (lang === "pt") return `Máx: ${val}`;
    if (lang === "ar") return `الحد الأقصى: ${val}`;
  }
  const underM = trimmed.match(/^under\s+(.+)$/i);
  if (underM) {
    const [, amt] = underM;
    if (lang === "fr") return `Moins de ${amt}`;
    if (lang === "es") return `Menos de ${amt}`;
    if (lang === "pt") return `Abaixo de ${amt}`;
    if (lang === "ar") return `أقل من ${amt}`;
  }
  // 7. Dynamic Toast Patterns
  const bookmarkSavedM = trimmed.match(/^(.+?)\s+saved to bookmarks$/i);
  if (bookmarkSavedM) {
    const [, name] = bookmarkSavedM;
    if (lang === "fr") return `${name} enregistré dans les favoris`;
    if (lang === "es") return `${name} guardado en favoritos`;
    if (lang === "pt") return `${name} salvo nos favoritos`;
    if (lang === "ar") return `تم حفظ ${name} في المحفوظات`;
  }
  const bookmarkRemovedM = trimmed.match(/^(.+?)\s+removed from bookmarks$/i);
  if (bookmarkRemovedM) {
    const [, name] = bookmarkRemovedM;
    if (lang === "fr") return `${name} retiré des favoris`;
    if (lang === "es") return `${name} eliminado de favoritos`;
    if (lang === "pt") return `${name} removido dos favoritos`;
    if (lang === "ar") return `تمت إزالة ${name} من المحفوظات`;
  }
  const friendReqM = trimmed.match(/^(.+?)\s+sent you a friend request\.?$/i);
  if (friendReqM) {
    const [, name] = friendReqM;
    if (lang === "fr") return `${name} vous a envoyé une demande d'ami.`;
    if (lang === "es") return `${name} te envió una solicitud de amistad.`;
    if (lang === "pt") return `${name} enviou um pedido de amizade.`;
    if (lang === "ar") return `أرسل لك ${name} طلب صداقة.`;
  }
  const friendConnM = trimmed.match(/^you and (.+?) are now connected(?: as golf friends)?!?$/i);
  if (friendConnM) {
    const [, name] = friendConnM;
    if (lang === "fr") return `Vous et ${name} êtes maintenant connectés !`;
    if (lang === "es") return `¡Tú y ${name} ahora están conectados!`;
    if (lang === "pt") return `Você e ${name} agora estão conectados!`;
    if (lang === "ar") return `أصبحت أنت و${name} متصلين الآن!`;
  }
  const friendAccM = trimmed.match(/^(.+?) accepted your friend request! you are now connected\.?$/i);
  if (friendAccM) {
    const [, name] = friendAccM;
    if (lang === "fr") return `${name} a accepté votre demande d'ami ! Vous êtes maintenant connectés.`;
    if (lang === "es") return `¡${name} aceptó tu solicitud de amistad! Ahora están conectados.`;
    if (lang === "pt") return `${name} aceitou seu pedido de amizade! Vocês agora estão conectados.`;
    if (lang === "ar") return `قبل ${name} طلب صداقتك! أصبحتما متصلين الآن.`;
  }
  const friendReqOpenClubM = trimmed.match(/^(.+?) sent you a friend request to connect on openclub\.?$/i);
  if (friendReqOpenClubM) {
    const [, name] = friendReqOpenClubM;
    if (lang === "fr") return `${name} vous a envoyé une demande d'ami sur OpenClub.`;
    if (lang === "es") return `${name} te envió una solicitud de amistad para conectar en OpenClub.`;
    if (lang === "pt") return `${name} enviou um pedido de amizade para conectar no OpenClub.`;
    if (lang === "ar") return `أرسل لك ${name} طلب صداقة للتواصل على OpenClub.`;
  }
  const whsMoreRoundsM = trimmed.match(/^(\d+)\s+more\s+rounds?\s+to\s+go\.\s*complete\s+20\s+attested\s+rounds\s+to\s+unlock\s+your\s+official\s+whs\s+index\.?$/i);
  if (whsMoreRoundsM) {
    const [, n] = whsMoreRoundsM;
    const isOne = n === "1";
    if (lang === "fr") return `Encore ${n} ${isOne ? "partie" : "parties"}. Complétez 20 parties attestées pour débloquer votre index WHS officiel.`;
    if (lang === "es") return `Faltan ${n} ${isOne ? "ronda" : "rondas"}. Completa 20 rondas certificadas para desbloquear tu índice WHS oficial.`;
    if (lang === "pt") return `Faltam ${n} ${isOne ? "rodada" : "rodadas"}. Complete 20 rodadas atestadas para desbloquear seu índice WHS oficial.`;
    if (lang === "ar") return `متبقي ${n} ${isOne ? "جولة" : "جولات"}. أكمل 20 جولة موثّقة لفتح مؤشر WHS الرسمي الخاص بك.`;
  }

  // 7b. Dynamic Eligibility Bottom-Sheet Patterns
  const multiReqM = trimmed.match(/^you don't meet (\d+) of the requirements for this tournament\.?$/i);
  if (multiReqM) {
    const [, n] = multiReqM;
    if (lang === "fr") return `Vous ne remplissez pas ${n} des critères requis pour ce tournoi.`;
    if (lang === "es") return `No cumples ${n} de los requisitos para este torneo.`;
    if (lang === "pt") return `Você não atende a ${n} dos requisitos para este torneio.`;
    if (lang === "ar") return `لا تستوفي ${n} من متطلبات هذه البطولة.`;
  }
  const hcpBelowM = trimmed.match(/^your handicap \(([\d.]+)\) is below the minimum required \(([\d.]+)\)\.?$/i);
  if (hcpBelowM) {
    const [, h, min] = hcpBelowM;
    if (lang === "fr") return `Votre handicap (${h}) est inférieur au minimum requis (${min}).`;
    if (lang === "es") return `Tu hándicap (${h}) está por debajo del mínimo requerido (${min}).`;
    if (lang === "pt") return `Seu handicap (${h}) está abaixo do mínimo exigido (${min}).`;
    if (lang === "ar") return `الهانديكاب الخاص بك (${h}) أقل من الحد الأدنى المطلوب (${min}).`;
  }
  const hcpAboveM = trimmed.match(/^your handicap \(([\d.]+)\) exceeds the (?:maximum allowed|platform maximum) \(([\d.]+)\)\.?$/i);
  if (hcpAboveM) {
    const [, h, max] = hcpAboveM;
    if (lang === "fr") return `Votre handicap (${h}) dépasse le maximum autorisé (${max}).`;
    if (lang === "es") return `Tu hándicap (${h}) supera el máximo permitido (${max}).`;
    if (lang === "pt") return `Seu handicap (${h}) excede o máximo permitido (${max}).`;
    if (lang === "ar") return `الهانديكاب الخاص بك (${h}) يتجاوز الحد الأقصى المسموح به (${max}).`;
  }
  const reqOrLowerM = trimmed.match(/^required:\s*([\d.]+)\s+or\s+lower$/i);
  if (reqOrLowerM) {
    const [, x] = reqOrLowerM;
    if (lang === "fr") return `Requis : ${x} ou moins`;
    if (lang === "es") return `Requerido: ${x} o menos`;
    if (lang === "pt") return `Exigido: ${x} ou menor`;
    if (lang === "ar") return `المطلوب: ${x} أو أقل`;
  }
  const reqGenericM = trimmed.match(/^required:\s*(.+)$/i);
  if (reqGenericM) {
    const [, val] = reqGenericM;
    const tVal = RAW_PHRASES[val.toLowerCase()]?.[lang] || loadedPacks[lang]?.[val.toLowerCase()] || val;
    if (lang === "fr") return `Requis : ${tVal}`;
    if (lang === "es") return `Requerido: ${tVal}`;
    if (lang === "pt") return `Exigido: ${tVal}`;
    if (lang === "ar") return `المطلوب: ${tVal}`;
  }
  const maxPlayersM = trimmed.match(/^max\s+(\d+)\s+players$/i);
  if (maxPlayersM) {
    const [, n] = maxPlayersM;
    if (lang === "fr") return `Max ${n} joueurs`;
    if (lang === "es") return `Máx. ${n} jugadores`;
    if (lang === "pt") return `Máx. ${n} jogadores`;
    if (lang === "ar") return `بحد أقصى ${n} لاعب`;
  }
  const venuePrefixM = trimmed.match(/^venue:\s*(.+)$/i);
  if (venuePrefixM) {
    const [, v] = venuePrefixM;
    if (lang === "fr") return `Lieu : ${v}`;
    if (lang === "es") return `Sede: ${v}`;
    if (lang === "pt") return `Local: ${v}`;
    if (lang === "ar") return `المكان: ${v}`;
  }
  const nextPrefixM = trimmed.match(/^next:\s*(.+)$/i);
  if (nextPrefixM) {
    const [, v] = nextPrefixM;
    if (lang === "fr") return `Suivant : ${v}`;
    if (lang === "es") return `Siguiente: ${v}`;
    if (lang === "pt") return `Próximo: ${v}`;
    if (lang === "ar") return `التالي: ${v}`;
  }
  const ongoingPrefixM = trimmed.match(/^ongoing:\s*(.+)$/i);
  if (ongoingPrefixM) {
    const [, v] = ongoingPrefixM;
    if (lang === "fr") return `En cours : ${v}`;
    if (lang === "es") return `En curso: ${v}`;
    if (lang === "pt") return `Em andamento: ${v}`;
    if (lang === "ar") return `جارٍ: ${v}`;
  }
  const allPrefixM = trimmed.match(/^all:\s*(.+)$/i);
  if (allPrefixM) {
    const [, v] = allPrefixM;
    if (lang === "fr") return `Tous : ${v}`;
    if (lang === "es") return `Todos: ${v}`;
    if (lang === "pt") return `Todos: ${v}`;
    if (lang === "ar") return `الكل: ${v}`;
  }
  const inDurationM = trimmed.match(/^in\s+(\d+)\s+(day|days|hour|hours|hr|hrs|min|mins|minute|minutes|week|weeks|month|months)$/i);
  if (inDurationM) {
    const [, n, unitRaw] = inDurationM;
    const isOne = n === "1";
    const u = unitRaw.toLowerCase();
    const isDay = u.startsWith("day");
    const isHour = u.startsWith("h");
    const isMin = u.startsWith("min");
    const isWeek = u.startsWith("week");
    if (lang === "fr") {
      const unit = isDay ? (isOne ? "jour" : "jours") : isHour ? (isOne ? "heure" : "heures") : isMin ? "min" : isWeek ? (isOne ? "semaine" : "semaines") : "mois";
      return `Dans ${n} ${unit}`;
    }
    if (lang === "es") {
      const unit = isDay ? (isOne ? "día" : "días") : isHour ? (isOne ? "hora" : "horas") : isMin ? "min" : isWeek ? (isOne ? "semana" : "semanas") : (isOne ? "mes" : "meses");
      return `En ${n} ${unit}`;
    }
    if (lang === "pt") {
      const unit = isDay ? (isOne ? "dia" : "dias") : isHour ? (isOne ? "hora" : "horas") : isMin ? "min" : isWeek ? (isOne ? "semana" : "semanas") : (isOne ? "mês" : "meses");
      return `Em ${n} ${unit}`;
    }
    if (lang === "ar") {
      const unit = isDay ? (isOne ? "يوم" : "أيام") : isHour ? (isOne ? "ساعة" : "ساعات") : isMin ? "دقيقة" : isWeek ? (isOne ? "أسبوع" : "أسابيع") : (isOne ? "شهر" : "أشهر");
      return `خلال ${n} ${unit}`;
    }
  }
  const nDayEventM = trimmed.match(/^(\d+)-day\s+event$/i);
  if (nDayEventM) {
    const [, n] = nDayEventM;
    const isOne = n === "1";
    if (lang === "fr") return `Événement de ${n} ${isOne ? "jour" : "jours"}`;
    if (lang === "es") return `Evento de ${n} ${isOne ? "día" : "días"}`;
    if (lang === "pt") return `Evento de ${n} ${isOne ? "dia" : "dias"}`;
    if (lang === "ar") return isOne ? "فعالية ليوم واحد" : `فعالية لمدة ${n} أيام`;
  }
  const dateActionM = trimmed.match(/^(ends|starts|updated):?\s+(.+)$/i);
  if (dateActionM) {
    const [, verbRaw, rest] = dateActionM;
    const v = verbRaw.toLowerCase();
    const cleanedRest = rest.replace(/^([A-Za-z]{3})\.\s+/, "$1 ");
    const tRest = translateDateString(cleanedRest, lang) || translateSingleSegment(rest.trim(), lang) || rest;
    if (lang === "fr") return v === "ends" ? `Finit le ${tRest}` : v === "starts" ? `Débute le ${tRest}` : `Mis à jour ${tRest}`;
    if (lang === "es") return v === "ends" ? `Termina el ${tRest}` : v === "starts" ? `Comienza el ${tRest}` : `Actualizado ${tRest}`;
    if (lang === "pt") return v === "ends" ? `Termina em ${tRest}` : v === "starts" ? `Começa em ${tRest}` : `Atualizado ${tRest}`;
    if (lang === "ar") return v === "ends" ? `ينتهي في ${tRest}` : v === "starts" ? `يبدأ في ${tRest}` : `محدّث ${tRest}`;
  }
  const countPillM = trimmed.match(/^(all|official tours|group games|normal rounds|solo rounds|upcoming|ongoing|completed|past|live|next)\s*\((\d+)\)$/i);
  if (countPillM) {
    const [, rawLbl, n] = countPillM;
    const tLbl = RAW_PHRASES[rawLbl.toLowerCase()]?.[lang] || loadedPacks[lang]?.[rawLbl.toLowerCase()] || rawLbl;
    return `${tLbl} (${n})`;
  }
  const billedAnnuallyM = trimmed.match(/^(.+?)\/mo billed annually · priority pro ranking & unlimited services$/i);
  if (billedAnnuallyM) {
    const [, amt] = billedAnnuallyM;
    if (lang === "fr") return `${amt}/mois facturé annuellement · Classement Pro prioritaire et services illimités`;
    if (lang === "es") return `${amt}/mes facturado anualmente · Posición Pro prioritaria y servicios ilimitados`;
    if (lang === "pt") return `${amt}/mês cobrado anualmente · Destaque Pro prioritário e serviços ilimitados`;
    if (lang === "ar") return `${amt}/شهرياً تُدفع سنوياً · أولوية الظهور للمدربين وخدمات غير محدودة`;
  }
  const billedSemiM = trimmed.match(/^(.+?)\/mo billed semi-annually · unlimited lessons & calendar$/i);
  if (billedSemiM) {
    const [, amt] = billedSemiM;
    if (lang === "fr") return `${amt}/mois facturé semestriellement · Cours illimités et calendrier`;
    if (lang === "es") return `${amt}/mes facturado semestralmente · Clases ilimitadas y calendario`;
    if (lang === "pt") return `${amt}/mês cobrado semestralmente · Aulas ilimitadas e calendário`;
    if (lang === "ar") return `${amt}/شهرياً تُدفع كل 6 أشهر · دروس غير محدودة وتقويم مباشر`;
  }
  const subPlanCtaM = trimmed.match(/^subscribe (yearly|mid-yearly|monthly)\s*·\s*(.+)$/i);
  if (subPlanCtaM) {
    const [, cycle, amt] = subPlanCtaM;
    const c = cycle.toLowerCase();
    if (lang === "fr") {
      const lbl = c === "yearly" ? "S'abonner à l'année" : c === "mid-yearly" ? "S'abonner (6 mois)" : "S'abonner au mois";
      return `${lbl} · ${amt}`;
    }
    if (lang === "es") {
      const lbl = c === "yearly" ? "Suscribirse anual" : c === "mid-yearly" ? "Suscribirse semestral" : "Suscribirse mensual";
      return `${lbl} · ${amt}`;
    }
    if (lang === "pt") {
      const lbl = c === "yearly" ? "Assinar anual" : c === "mid-yearly" ? "Assinar semestral" : "Assinar mensal";
      return `${lbl} · ${amt}`;
    }
    if (lang === "ar") {
      const lbl = c === "yearly" ? "اشترك سنوياً" : c === "mid-yearly" ? "اشترك نصف سنوياً" : "اشترك شهرياً";
      return `${lbl} · ${amt}`;
    }
  }
  const payUnlockM = trimmed.match(/^pay\s+(.+?)\s*&\s*unlock\s+studio$/i);
  if (payUnlockM) {
    const [, amt] = payUnlockM;
    if (lang === "fr") return `Payer ${amt} et débloquer le studio`;
    if (lang === "es") return `Pagar ${amt} y desbloquear estudio`;
    if (lang === "pt") return `Pagar ${amt} e desbloquear estúdio`;
    if (lang === "ar") return `ادفع ${amt} وافتح الاستوديو`;
  }
  const validThroughM = trimmed.match(/^valid\s+through\s+(.+)$/i);
  if (validThroughM) {
    const [, rest] = validThroughM;
    const cleanedRest = rest.replace(/^([A-Za-z]{3})\.\s+/, "$1 ");
    const tDate = translateDateString(cleanedRest, lang) || rest;
    if (lang === "fr") return `Valable jusqu'au ${tDate}`;
    if (lang === "es") return `Válido hasta ${tDate}`;
    if (lang === "pt") return `Válido até ${tDate}`;
    if (lang === "ar") return `صالح حتى ${tDate}`;
  }

  // 7c. Dynamic Backend Notification Titles & Bodies
  const starReviewTitleM = trimmed.match(/^new\s+(\d+)-star\s+review$/i);
  if (starReviewTitleM) {
    const [, stars] = starReviewTitleM;
    if (lang === "fr") return `Nouvel avis ${stars} étoiles`;
    if (lang === "es") return `Nueva reseña de ${stars} estrellas`;
    if (lang === "pt") return `Nova avaliação de ${stars} estrelas`;
    if (lang === "ar") return `تقييم جديد (${stars} نجوم)`;
  }
  const ratedBodyM = trimmed.match(/^a student rated "([^"]+)" (\d+)\/5 stars(?:: "([^"]+)")?\.?$/i);
  if (ratedBodyM) {
    const [, rawSvc, stars, comment] = ratedBodyM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    const tail = comment ? `: "${comment}"` : "";
    if (lang === "fr") return `Un élève a noté « ${svc} » ${stars}/5 étoiles${tail}.`;
    if (lang === "es") return `Un alumno calificó "${svc}" con ${stars}/5 estrellas${tail}.`;
    if (lang === "pt") return `Um aluno avaliou "${svc}" com ${stars}/5 estrelas${tail}.`;
    if (lang === "ar") return `قيّم أحد الطلاب "${svc}" بـ ${stars}/5 نجوم${tail}.`;
  }
  const payoutSentM = trimmed.match(/^your payout of (.+?) \(([^)]+)\) has been sent to (.+?)\.?$/i);
  if (payoutSentM) {
    const [, amt, ref, bank] = payoutSentM;
    if (lang === "fr") return `Votre versement de ${amt} (${ref}) a été envoyé à ${bank}.`;
    if (lang === "es") return `Tu retiro de ${amt} (${ref}) ha sido enviado a ${bank}.`;
    if (lang === "pt") return `Seu repasse de ${amt} (${ref}) foi enviado para ${bank}.`;
    if (lang === "ar") return `تم إرسال مبلغ السحب ${amt} (${ref}) إلى ${bank}.`;
  }
  const payoutReqM = trimmed.match(/^your payout request of (.+?) \(([^)]+)\) to (.+?) has been received and is being processed\.?$/i);
  if (payoutReqM) {
    const [, amt, ref, bank] = payoutReqM;
    if (lang === "fr") return `Votre demande de versement de ${amt} (${ref}) vers ${bank} a été reçue et est en cours de traitement.`;
    if (lang === "es") return `Tu solicitud de retiro de ${amt} (${ref}) a ${bank} ha sido recibida y está siendo procesada.`;
    if (lang === "pt") return `Sua solicitação de repasse de ${amt} (${ref}) para ${bank} foi recebida e está em processamento.`;
    if (lang === "ar") return `تم استلام طلب السحب بمبلغ ${amt} (${ref}) إلى ${bank} وجارٍ معالجته.`;
  }
  const reminderM = trimmed.match(/^reminder:\s*"([^"]+)" with (.+?) on (.+?) \(([^)]+)\)\.?$/i);
  if (reminderM) {
    const [, rawSvc, who, when, code] = reminderM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    const tWhen = translateDateString(when, lang) || when;
    if (lang === "fr") return `Rappel : « ${svc} » avec ${who} le ${tWhen} (${code}).`;
    if (lang === "es") return `Recordatorio: "${svc}" con ${who} el ${tWhen} (${code}).`;
    if (lang === "pt") return `Lembrete: "${svc}" com ${who} em ${tWhen} (${code}).`;
    if (lang === "ar") return `تذكير: "${svc}" مع ${who} في ${tWhen} (${code}).`;
  }
  const startsAtM = trimmed.match(/^"([^"]+)" with (.+?) starts at (.+?)\.(?:\s*see you at the club!)?$/i);
  if (startsAtM) {
    const [, rawSvc, who, when] = startsAtM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    const tWhen = translateDateString(when, lang) || when;
    if (lang === "fr") return `« ${svc} » avec ${who} commence à ${tWhen}.`;
    if (lang === "es") return `"${svc}" con ${who} comienza el ${tWhen}.`;
    if (lang === "pt") return `"${svc}" com ${who} começa em ${tWhen}.`;
    if (lang === "ar") return `يبدأ "${svc}" مع ${who} في ${tWhen}.`;
  }
  const autoCompM = trimmed.match(/^"([^"]+)" \(([^)]+)\) was automatically marked completed and added to your available balance\.?$/i);
  if (autoCompM) {
    const [, rawSvc, code] = autoCompM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    if (lang === "fr") return `« ${svc} » (${code}) a été marqué terminé et ajouté à votre solde disponible.`;
    if (lang === "es") return `"${svc}" (${code}) se marcó completada automáticamente y se añadió a tu saldo disponible.`;
    if (lang === "pt") return `"${svc}" (${code}) foi concluída automaticamente e adicionada ao seu saldo disponível.`;
    if (lang === "ar") return `تم إكمال "${svc}" (${code}) تلقائياً وإضافتها إلى رصيدك المتاح.`;
  }
  const completeRateM = trimmed.match(/^"([^"]+)" \(([^)]+)\) is complete\. rate your pro or report an issue within 48 hours in my lessons\.?$/i);
  if (completeRateM) {
    const [, rawSvc, code] = completeRateM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    if (lang === "fr") return `« ${svc} » (${code}) est terminé. Notez votre Pro ou signalez un problème sous 48 h dans Mes cours.`;
    if (lang === "es") return `"${svc}" (${code}) ha finalizado. Califica a tu Pro o reporta un problema en 48 h en Mis clases.`;
    if (lang === "pt") return `"${svc}" (${code}) foi concluída. Avalie seu Pro ou relate um problema em 48h em Minhas aulas.`;
    if (lang === "ar") return `اكتمل "${svc}" (${code}). قيّم مدربك أو أبلغ عن مشكلة خلال 48 ساعة في دروسي.`;
  }
  const sessionConfM = trimmed.match(/^your session "([^"]+)" with pro (.+?) on (.+?) is confirmed \(([^)]+)\)\.?$/i);
  if (sessionConfM) {
    const [, rawSvc, proName, when, code] = sessionConfM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    const tWhen = translateDateString(when, lang) || when;
    if (lang === "fr") return `Votre séance « ${svc} » avec Pro ${proName} le ${tWhen} est confirmée (${code}).`;
    if (lang === "es") return `Tu sesión "${svc}" con Pro ${proName} el ${tWhen} está confirmada (${code}).`;
    if (lang === "pt") return `Sua aula "${svc}" com Pro ${proName} em ${tWhen} está confirmada (${code}).`;
    if (lang === "ar") return `تم تأكيد جلستك "${svc}" مع المحترف ${proName} في ${tWhen} (${code}).`;
  }
  const bookedM = trimmed.match(/^(.+?) booked "([^"]+)" for (.+?) \(([^)]+)\)\.?$/i);
  if (bookedM) {
    const [, who, rawSvc, when, code] = bookedM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    const tWhen = translateDateString(when, lang) || when;
    if (lang === "fr") return `${who} a réservé « ${svc} » pour le ${tWhen} (${code}).`;
    if (lang === "es") return `${who} reservó "${svc}" para el ${tWhen} (${code}).`;
    if (lang === "pt") return `${who} reservou "${svc}" para ${tWhen} (${code}).`;
    if (lang === "ar") return `حجز ${who} "${svc}" في ${tWhen} (${code}).`;
  }
  const acceptedNewTimeM = trimmed.match(/^(.+?) accepted your new time for "([^"]+)" \(([^)]+)\):\s*(.+?)\.?$/i);
  if (acceptedNewTimeM) {
    const [, who, rawSvc, code, when] = acceptedNewTimeM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    const tWhen = translateDateString(when, lang) || when;
    if (lang === "fr") return `${who} a accepté votre nouvel horaire pour « ${svc} » (${code}) : ${tWhen}.`;
    if (lang === "es") return `${who} aceptó tu nuevo horario para "${svc}" (${code}): ${tWhen}.`;
    if (lang === "pt") return `${who} aceitou seu novo horário para "${svc}" (${code}): ${tWhen}.`;
    if (lang === "ar") return `وافق ${who} على الموعد الجديد لـ "${svc}" (${code}): ${tWhen}.`;
  }
  const proposedTimeM = trimmed.match(/^(.+?) proposed moving "([^"]+)" \(([^)]+)\) to (.+?)\. open my lessons to accept or decline\.?$/i);
  if (proposedTimeM) {
    const [, who, rawSvc, code, when] = proposedTimeM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    const tWhen = translateDateString(when, lang) || when;
    if (lang === "fr") return `${who} propose de déplacer « ${svc} » (${code}) au ${tWhen}. Ouvrez Mes cours pour répondre.`;
    if (lang === "es") return `${who} propuso mover "${svc}" (${code}) al ${tWhen}. Abre Mis clases para aceptar o rechazar.`;
    if (lang === "pt") return `${who} propôs mover "${svc}" (${code}) para ${tWhen}. Abra Minhas aulas para responder.`;
    if (lang === "ar") return `اقترح ${who} نقل "${svc}" (${code}) إلى ${tWhen}. افتح دروسي للقبول أو الرفض.`;
  }
  const declinedTimeM = trimmed.match(/^(.+?) declined your proposed time for "([^"]+)" \(([^)]+)\)\. the original time stands\.?$/i);
  if (declinedTimeM) {
    const [, who, rawSvc, code] = declinedTimeM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    if (lang === "fr") return `${who} a refusé l'horaire proposé pour « ${svc} » (${code}). L'horaire initial est maintenu.`;
    if (lang === "es") return `${who} rechazó el horario propuesto para "${svc}" (${code}). Se mantiene la hora original.`;
    if (lang === "pt") return `${who} recusou o horário proposto para "${svc}" (${code}). O horário original permanece.`;
    if (lang === "ar") return `رفض ${who} الموعد المقترح لـ "${svc}" (${code}). يبقى الموعد الأصلي كما هو.`;
  }
  const teeOffNotifM = trimmed.match(/^(.+?)\s+just teed off (at|in) (.+?)(?:\s*⛳)?$/i);
  if (teeOffNotifM) {
    const [, who, , venue] = teeOffNotifM;
    if (lang === "fr") return `${who} vient de prendre le départ à ${venue} ⛳`;
    if (lang === "es") return `${who} acaba de salir en ${venue} ⛳`;
    if (lang === "pt") return `${who} acabou de iniciar a rodada em ${venue} ⛳`;
    if (lang === "ar") return `بدأ ${who} اللعب للتو في ${venue} ⛳`;
  }
  const qrConnM = trimmed.match(/^you and (.+?) are now connected as golf friends via qr code scan\.?$/i);
  if (qrConnM) {
    const [, who] = qrConnM;
    if (lang === "fr") return `Vous et ${who} êtes maintenant amis de golf via QR Code.`;
    if (lang === "es") return `Tú y ${who} ahora son amigos de golf mediante código QR.`;
    if (lang === "pt") return `Você e ${who} agora são amigos de golfe via QR Code.`;
    if (lang === "ar") return `أصبحت أنت و${who} أصدقاء غولف عبر مسح رمز QR.`;
  }
  const expiredGameM = trimmed.match(/^"([^"]+)" \(([^)]+)\) passed its tee-off window by 4 hours without starting and was automatically closed\.?$/i);
  if (expiredGameM) {
    const [, name, code] = expiredGameM;
    if (lang === "fr") return `« ${name} » (${code}) a dépassé son créneau de départ de 4 h sans démarrer et a été fermé automatiquement.`;
    if (lang === "es") return `"${name}" (${code}) superó su horario de salida por 4 horas sin iniciar y se cerró automáticamente.`;
    if (lang === "pt") return `"${name}" (${code}) passou da janela de saída em 4 horas sem iniciar e foi encerrado automaticamente.`;
    if (lang === "ar") return `تجاوزت "${name}" (${code}) موعد انطلاقها بـ 4 ساعات دون بدء وتم إغلاقها تلقائياً.`;
  }
  const autoClosedM = trimmed.match(/^your ongoing round at (.+?) was automatically closed after 2 hours of inactivity\.?$/i);
  if (autoClosedM) {
    const [, course] = autoClosedM;
    if (lang === "fr") return `Votre partie en cours à ${course} a été fermée automatiquement après 2 heures d'inactivité.`;
    if (lang === "es") return `Tu ronda en curso en ${course} se cerró automáticamente tras 2 horas de inactividad.`;
    if (lang === "pt") return `Sua rodada em andamento em ${course} foi encerrada automaticamente após 2 horas de inatividade.`;
    if (lang === "ar") return `تم إغلاق جولتك الجارية في ${course} تلقائياً بعد ساعتين من عدم النشاط.`;
  }
  const joinedGameM = trimmed.match(/^(.+?) joined "([^"]+)" \(([^)]+)\)\.?$/i);
  if (joinedGameM) {
    const [, who, name, code] = joinedGameM;
    if (lang === "fr") return `${who} a rejoint « ${name} » (${code}).`;
    if (lang === "es") return `${who} se unió a "${name}" (${code}).`;
    if (lang === "pt") return `${who} entrou em "${name}" (${code}).`;
    if (lang === "ar") return `انضم ${who} إلى "${name}" (${code}).`;
  }
  const stillPlayingM = trimmed.match(/^enter your next hole score (at|in) (.+?) or your round will auto-(close|withdraw) in 1 hour\.?$/i);
  if (stillPlayingM) {
    const [, , place] = stillPlayingM;
    if (lang === "fr") return `Saisissez votre prochain score à ${place}, sinon votre partie se fermera dans 1 heure.`;
    if (lang === "es") return `Ingresa tu siguiente hoyo en ${place} o tu ronda se cerrará automáticamente en 1 hora.`;
    if (lang === "pt") return `Registre o próximo buraco em ${place} ou sua rodada será encerrada em 1 hora.`;
    if (lang === "ar") return `أدخل نتيجة الحفرة التالية في ${place} وإلا ستُغلق جولتك تلقائياً خلال ساعة.`;
  }
  const proPausedM = trimmed.match(/^your verified club pro coaching status at (.+?) has been paused by an administrator\.?$/i);
  if (proPausedM) {
    const [, club] = proPausedM;
    if (lang === "fr") return `Votre statut de Pro de club vérifié à ${club} a été suspendu par un administrateur.`;
    if (lang === "es") return `Tu estado de Pro de club verificado en ${club} ha sido pausado por un administrador.`;
    if (lang === "pt") return `Seu status de Pro de clube verificado em ${club} foi pausado por um administrador.`;
    if (lang === "ar") return `تم إيقاف حالة التدريب كمدرب نادي معتمد في ${club} مؤقتاً بواسطة المسؤول.`;
  }
  const proApprovedClubM = trimmed.match(/^congratulations! you are now a verified club pro at (.+?)\. open my coaching studio to publish lessons and accept bookings\.?$/i);
  if (proApprovedClubM) {
    const [, club] = proApprovedClubM;
    if (lang === "fr") return `Félicitations ! Vous êtes désormais Pro de club vérifié à ${club}. Ouvrez Mon Studio Coaching pour publier des cours et accepter des réservations.`;
    if (lang === "es") return `¡Felicidades! Ahora eres Pro de club verificado en ${club}. Abre Mi Estudio de Coaching para publicar clases y aceptar reservas.`;
    if (lang === "pt") return `Parabéns! Agora você é um Pro de clube verificado em ${club}. Abra Meu Estúdio de Coaching para publicar aulas e aceitar reservas.`;
    if (lang === "ar") return `تهانينا! أصبحت الآن مدرب نادي معتمداً في ${club}. افتح استوديو التدريب لنشر الدروس وقبول الحجوزات.`;
  }
  const proNotApprovedM = trimmed.match(/^your pro coaching application was not approved at this time\.(?:\s*note:\s*(.+))?$/i);
  if (proNotApprovedM) {
    const [, note] = proNotApprovedM;
    if (lang === "fr") return `Votre candidature de Coaching Pro n'a pas été approuvée pour le moment.${note ? ` Note : ${note}` : ""}`;
    if (lang === "es") return `Tu solicitud de Coaching Pro no fue aprobada en este momento.${note ? ` Nota: ${note}` : ""}`;
    if (lang === "pt") return `Sua candidatura de Coaching Pro não foi aprovada no momento.${note ? ` Nota: ${note}` : ""}`;
    if (lang === "ar") return `لم تتم الموافقة على طلب التدريب المحترف في هذا الوقت.${note ? ` ملاحظة: ${note}` : ""}`;
  }
  const clubVerifiedM = trimmed.match(/^your membership at (.+?) has been verified by your club administrator\.?$/i);
  if (clubVerifiedM) {
    const [, club] = clubVerifiedM;
    if (lang === "fr") return `Votre adhésion à ${club} a été vérifiée par l'administrateur de votre club.`;
    if (lang === "es") return `Tu membresía en ${club} ha sido verificada por el administrador de tu club.`;
    if (lang === "pt") return `Sua associação em ${club} foi verificada pelo administrador do clube.`;
    if (lang === "ar") return `تم توثيق عضويتك في ${club} من قِبل مسؤول النادي.`;
  }
  const payoutDisbursedRefM = trimmed.match(/^your payout of (.+?) has been disbursed to (.+?) \(([^)]+)\)\. ref:\s*(.+)$/i);
  if (payoutDisbursedRefM) {
    const [, amt, bank, acct, ref] = payoutDisbursedRefM;
    if (lang === "fr") return `Votre versement de ${amt} a été versé sur ${bank} (${acct}). Réf : ${ref}`;
    if (lang === "es") return `Tu retiro de ${amt} ha sido enviado a ${bank} (${acct}). Ref: ${ref}`;
    if (lang === "pt") return `Seu repasse de ${amt} foi enviado para ${bank} (${acct}). Ref: ${ref}`;
    if (lang === "ar") return `تم صرف مبلغ السحب ${amt} إلى ${bank} (${acct}). المرجع: ${ref}`;
  }
  const payoutPendingRefM = trimmed.match(/^your payout request of (.+?) to (.+?) \(([^)]+)\) (?:has been submitted and )?is pending review\.?$/i);
  if (payoutPendingRefM) {
    const [, amt, bank, acct] = payoutPendingRefM;
    if (lang === "fr") return `Votre demande de versement de ${amt} vers ${bank} (${acct}) est en attente de validation.`;
    if (lang === "es") return `Tu solicitud de retiro de ${amt} a ${bank} (${acct}) está pendiente de revisión.`;
    if (lang === "pt") return `Sua solicitação de repasse de ${amt} para ${bank} (${acct}) está em análise.`;
    if (lang === "ar") return `طلب السحب بمبلغ ${amt} إلى ${bank} (${acct}) قيد المراجعة.`;
  }
  const payoutDeclinedM = trimmed.match(/^your payout request of (.+?) was declined:\s*(.+?)\.\s*funds (?:have been unlocked and )?returned to (?:your )?available balance\.?$/i);
  if (payoutDeclinedM) {
    const [, amt, reason] = payoutDeclinedM;
    if (lang === "fr") return `Votre demande de versement de ${amt} a été refusée : ${reason}. Les fonds ont été remis sur votre solde disponible.`;
    if (lang === "es") return `Tu solicitud de retiro de ${amt} fue rechazada: ${reason}. Los fondos volvieron a tu saldo disponible.`;
    if (lang === "pt") return `Sua solicitação de repasse de ${amt} foi recusada: ${reason}. Os fundos retornaram ao seu saldo disponível.`;
    if (lang === "ar") return `تم رفض طلب السحب بمبلغ ${amt}: ${reason}. أُعيدت الأموال إلى رصيدك المتاح.`;
  }
  const cancelledHostM = trimmed.match(/^"([^"]+)" \(([^)]+)\) was cancelled by the host\.?$/i);
  if (cancelledHostM) {
    const [, name, code] = cancelledHostM;
    if (lang === "fr") return `« ${name} » (${code}) a été annulé par l'hôte.`;
    if (lang === "es") return `"${name}" (${code}) fue cancelada por el anfitrión.`;
    if (lang === "pt") return `"${name}" (${code}) foi cancelado pelo anfitrião.`;
    if (lang === "ar") return `تم إلغاء "${name}" (${code}) من قِبل المضيف.`;
  }
  const leftGameM = trimmed.match(/^(.+?) left "([^"]+)" \(([^)]+)\)\. their spot is now open\.?$/i);
  if (leftGameM) {
    const [, who, name, code] = leftGameM;
    if (lang === "fr") return `${who} a quitté « ${name} » (${code}). Sa place est libre.`;
    if (lang === "es") return `${who} salió de "${name}" (${code}). Su lugar quedó libre.`;
    if (lang === "pt") return `${who} saiu de "${name}" (${code}). A vaga está disponível.`;
    if (lang === "ar") return `غادر ${who} "${name}" (${code}). مقعده متاح الآن.`;
  }
  const withdrewGameM = trimmed.match(/^(.+?) withdrew from "([^"]+)" \(([^)]+)\) after (\d+) hole\(s\)\.?$/i);
  if (withdrewGameM) {
    const [, who, name, code, holes] = withdrewGameM;
    if (lang === "fr") return `${who} s'est retiré de « ${name} » (${code}) après ${holes} trou(s).`;
    if (lang === "es") return `${who} se retiró de "${name}" (${code}) después de ${holes} hoyo(s).`;
    if (lang === "pt") return `${who} desistiu de "${name}" (${code}) após ${holes} buraco(s).`;
    if (lang === "ar") return `انسحب ${who} من "${name}" (${code}) بعد ${holes} حفرة.`;
  }
  const hostUpdatedM = trimmed.match(/^the host updated "([^"]+)" \(([^)]+)\)\. check the lobby for the latest details\.?$/i);
  if (hostUpdatedM) {
    const [, name, code] = hostUpdatedM;
    if (lang === "fr") return `L'hôte a mis à jour « ${name} » (${code}). Consultez le salon pour les derniers détails.`;
    if (lang === "es") return `El anfitrión actualizó "${name}" (${code}). Revisa la sala para ver los detalles.`;
    if (lang === "pt") return `O anfitrião atualizou "${name}" (${code}). Veja o lobby para os últimos detalhes.`;
    if (lang === "ar") return `حدّث المضيف "${name}" (${code}). تفقد الردهة لآخر التفاصيل.`;
  }
  const autoWithdrawnM = trimmed.match(/^your ongoing round in "([^"]+)" \(([^)]+)\) was automatically withdrawn after 2 hours of inactivity\.?$/i);
  if (autoWithdrawnM) {
    const [, name, code] = autoWithdrawnM;
    if (lang === "fr") return `Votre partie dans « ${name} » (${code}) a été retirée automatiquement après 2 heures d'inactivité.`;
    if (lang === "es") return `Tu ronda en "${name}" (${code}) se retiró automáticamente tras 2 horas de inactividad.`;
    if (lang === "pt") return `Sua rodada em "${name}" (${code}) foi encerrada automaticamente após 2 horas de inatividade.`;
    if (lang === "ar") return `تم سحب جولتك في "${name}" (${code}) تلقائياً بعد ساعتين من عدم النشاط.`;
  }
  const waitingBookingsM = trimmed.match(/^(\d+)\s+upcoming\s+bookings?\s+waiting$/i);
  if (waitingBookingsM) {
    const n = Number(waitingBookingsM[1]);
    if (lang === "fr") return `${n} réservation${n === 1 ? "" : "s"} à venir en attente`;
    if (lang === "es") return `${n} reserva${n === 1 ? "" : "s"} próxima${n === 1 ? "" : "s"} en espera`;
    if (lang === "pt") return `${n} agendamento${n === 1 ? "" : "s"} futuro${n === 1 ? "" : "s"} aguardando`;
    if (lang === "ar") return `${n} ${n === 1 ? "حجز قادم" : "حجوزات قادمة"} بانتظارك`;
  }
  const expiredBookNotifM = trimmed.match(/^a golfer booked "([^"]+)" for (.+?)\.\s*renew your pro plan or redeem a coupon to view golfer's details\.?$/i);
  if (expiredBookNotifM) {
    const [, svc, when] = expiredBookNotifM;
    if (lang === "fr") return `Un golfeur a réservé « ${svc} » pour ${when}. Renouvelez votre forfait Pro ou utilisez un coupon pour voir les détails du golfeur.`;
    if (lang === "es") return `Un golfista reservó "${svc}" para ${when}. Renueva tu Plan Pro o canjea un cupón para ver los detalles del golfista.`;
    if (lang === "pt") return `Um golfista agendou "${svc}" para ${when}. Renove seu Plano Pro ou resgate um cupom para ver os detalhes do golfista.`;
    if (lang === "ar") return `حجز لاعب "${svc}" في ${when}. جدّد خطتك الاحترافية أو استخدم قسيمة لعرض تفاصيل اللاعب.`;
  }
  const couponAppliedM = trimmed.match(/^coupon ([A-Z0-9_-]+) applied! active for (\d+) months?\.?$/i);
  if (couponAppliedM) {
    const [, code, months] = couponAppliedM;
    if (lang === "fr") return `Coupon ${code} appliqué ! Actif pendant ${months} mois.`;
    if (lang === "es") return `¡Cupón ${code} aplicado! Activo por ${months} ${Number(months) === 1 ? "mes" : "meses"}.`;
    if (lang === "pt") return `Cupom ${code} aplicado! Ativo por ${months} ${Number(months) === 1 ? "mês" : "meses"}.`;
    if (lang === "ar") return `تم تطبيق القسيمة ${code}! نشطة لمدة ${months} ${Number(months) === 1 ? "شهر" : "أشهر"}.`;
  }
  const sessionDoneReviewM = trimmed.match(/^your "([^"]+)" session \(([^)]+)\) is complete\. leave a review or view your coach's notes in my lessons\.?$/i);
  if (sessionDoneReviewM) {
    const [, rawSvc, code] = sessionDoneReviewM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    if (lang === "fr") return `Votre séance « ${svc} » (${code}) est terminée. Laissez un avis ou consultez les notes de votre coach dans Mes cours.`;
    if (lang === "es") return `Tu sesión de "${svc}" (${code}) ha finalizado. Deja una reseña o consulta las notas en Mis clases.`;
    if (lang === "pt") return `Sua aula "${svc}" (${code}) foi concluída. Deixe uma avaliação ou veja as notas em Minhas aulas.`;
    if (lang === "ar") return `اكتملت جلستك "${svc}" (${code}). اترك تقييماً أو اعرض ملاحظات المدرب في دروسي.`;
  }
  const noShowBodyM = trimmed.match(/^your pro marked "([^"]+)" \(([^)]+)\) as a no-show\.?$/i);
  if (noShowBodyM) {
    const [, rawSvc, code] = noShowBodyM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    if (lang === "fr") return `Votre Pro a marqué « ${svc} » (${code}) comme absence.`;
    if (lang === "es") return `Tu Pro marcó "${svc}" (${code}) como no asistió.`;
    if (lang === "pt") return `Seu Pro marcou "${svc}" (${code}) como ausência.`;
    if (lang === "ar") return `سجّل مدربك "${svc}" (${code}) كعدم حضور.`;
  }
  const practiceNotesM = trimmed.match(/^your pro added practice notes for "([^"]+)" \(([^)]+)\)\.?$/i);
  if (practiceNotesM) {
    const [, rawSvc, code] = practiceNotesM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    if (lang === "fr") return `Votre Pro a ajouté des notes d'entraînement pour « ${svc} » (${code}).`;
    if (lang === "es") return `Tu Pro añadió notas de práctica para "${svc}" (${code}).`;
    if (lang === "pt") return `Seu Pro adicionou notas de treino para "${svc}" (${code}).`;
    if (lang === "ar") return `أضاف مدربك ملاحظات تدريبية لـ "${svc}" (${code}).`;
  }
  const reschedBodyM = trimmed.match(/^(.+?) rescheduled "([^"]+)" \(([^)]+)\) to (.+?)\.?$/i);
  if (reschedBodyM) {
    const [, who, rawSvc, code, when] = reschedBodyM;
    const svc = RAW_PHRASES[rawSvc.toLowerCase()]?.[lang] || rawSvc;
    const tWhen = translateDateString(when, lang) || when;
    if (lang === "fr") return `${who} a reprogrammé « ${svc} » (${code}) au ${tWhen}.`;
    if (lang === "es") return `${who} reprogramó "${svc}" (${code}) para el ${tWhen}.`;
    if (lang === "pt") return `${who} reagendou "${svc}" (${code}) para ${tWhen}.`;
    if (lang === "ar") return `أعاد ${who} جدولة "${svc}" (${code}) إلى ${tWhen}.`;
  }

  // 8. Date / Month / Weekday localization
  const dateTranslated = translateDateString(trimmed, lang);
  if (dateTranslated) return dateTranslated;

  return null;
}

function translateSingleSegment(trimmed: string, lang: Exclude<SupportedLanguageCode, "en">): string | null {
  const normalized = trimmed.toLowerCase().replace(/\s+/g, " ");
  return (
    RAW_PHRASES[normalized]?.[lang] ||
    loadedPacks[lang]?.[normalized] ||
    translateDynamicPattern(trimmed, lang)
  );
}

function translatePhrase(raw: string, lang: SupportedLanguageCode): string | null {
  if (lang === "en") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 260) return null;

  let translated = translateSingleSegment(trimmed, lang);

  // Compound-segment fallback for " · " or " • " joined metadata strings (e.g. "Swing Analysis · 60 min · Stroke Play")
  if (!translated && (trimmed.includes(" · ") || trimmed.includes(" • "))) {
    const sep = trimmed.includes(" · ") ? " · " : " • ";
    const parts = trimmed.split(sep);
    let anyChanged = false;
    const mapped = parts.map((p) => {
      const t = translateSingleSegment(p.trim(), lang);
      if (t) {
        anyChanged = true;
        return t;
      }
      return p;
    });
    if (anyChanged) {
      translated = mapped.join(sep);
    }
  }

  if (!translated) return null;
  // Preserve leading/trailing whitespace
  const lead = raw.match(/^\s*/)?.[0] || "";
  const trail = raw.match(/\s*$/)?.[0] || "";
  return `${lead}${translated}${trail}`;
}

function applyTranslationsToRoot(root: HTMLElement, lang: SupportedLanguageCode) {
  // 1. Walk text nodes (including <option> labels inside selects)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    const parentTag = node.parentElement?.tagName;
    if (parentTag !== "SCRIPT" && parentTag !== "STYLE") {
      const current = node.nodeValue || "";

      // If React itself mutated this text node to a brand-new English string since our last write,
      // refresh originalTextMap so we never overwrite React's new text with a stale cached phrase.
      if (lastAppliedTextMap.has(node) && current !== lastAppliedTextMap.get(node)) {
        originalTextMap.set(node, current);
        lastAppliedTextMap.delete(node);
      }

      if (lang === "en") {
        const orig = originalTextMap.get(node);
        if (orig !== undefined && current !== orig) {
          node.nodeValue = orig;
        }
        lastAppliedTextMap.delete(node);
      } else {
        const source = originalTextMap.get(node) ?? current;
        const translated = translatePhrase(source, lang);
        if (translated) {
          if (!originalTextMap.has(node)) {
            originalTextMap.set(node, source);
          }
          if (translated !== current) {
            node.nodeValue = translated;
          }
          lastAppliedTextMap.set(node, translated);
        } else if (originalTextMap.has(node) && current !== source) {
          // Switching from another non-English language (e.g. FR -> ES): never leave stale FR text behind
          node.nodeValue = source;
          lastAppliedTextMap.delete(node);
        }
      }
    }
    node = walker.nextNode() as Text | null;
  }

  // 2. Translate input/textarea placeholders
  const inputs = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "input[placeholder], textarea[placeholder]",
  );
  inputs.forEach((el) => {
    const current = el.placeholder || "";
    if (lastAppliedPlaceholderMap.has(el) && current !== lastAppliedPlaceholderMap.get(el)) {
      originalPlaceholderMap.set(el, current);
      lastAppliedPlaceholderMap.delete(el);
    }

    if (lang === "en") {
      const orig = originalPlaceholderMap.get(el);
      if (orig !== undefined && current !== orig) {
        el.placeholder = orig;
      }
      lastAppliedPlaceholderMap.delete(el);
    } else {
      const source = originalPlaceholderMap.get(el) ?? current;
      const translated = translatePhrase(source, lang);
      if (translated) {
        if (!originalPlaceholderMap.has(el)) {
          originalPlaceholderMap.set(el, source);
        }
        if (translated !== current) {
          el.placeholder = translated;
        }
        lastAppliedPlaceholderMap.set(el, translated);
      } else if (originalPlaceholderMap.has(el) && current !== source) {
        el.placeholder = source;
        lastAppliedPlaceholderMap.delete(el);
      }
    }
  });
}

export function MobileAutoTranslator({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { lang, dir } = useMobileI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isApplyingRef = useRef(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let cancelled = false;
    let rafId = 0;

    const runApply = () => {
      if (cancelled || !rootRef.current || isApplyingRef.current) return;
      isApplyingRef.current = true;
      try {
        applyTranslationsToRoot(rootRef.current, lang);
      } finally {
        isApplyingRef.current = false;
      }
    };

    if (lang === "en") {
      runApply();
      return;
    }

    const observer = new MutationObserver(() => {
      if (isApplyingRef.current) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(runApply);
    });

    const startObserving = () => {
      if (cancelled || !rootRef.current) return;
      runApply();
      observer.observe(rootRef.current, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    };

    // If the language pack is already loaded, apply synchronously; otherwise load it first
    // so switching FR -> ES / ES -> PT / PT -> AR swaps cleanly in a single atomic pass.
    if (loadedPacks[lang]) {
      startObserving();
    } else {
      void loadLanguagePack(lang).then(() => {
        startObserving();
      });
    }

    return () => {
      cancelled = true;
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [lang]);

  return (
    <div
      ref={rootRef}
      dir={dir}
      data-mobile-i18n-root="true"
      className={className || "flex-1 flex flex-col min-h-0 h-full"}
    >
      {children}
    </div>
  );
}
