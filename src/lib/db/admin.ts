/**
 * Trusted DB access for engines/webhooks (replaces Supabase service-role clients).
 * Call `ensureDbReady()` then use Sequelize models from `@/db`.
 */
export { ensureDbReady } from "@/db/ready";
export {
  sequelize,
  User,
  WaAccount,
  WaProfile,
  WaContact,
  WaConversation,
  WaMessage,
  WaWhatsappConfig,
  WaTag,
  WaPipeline,
  WaDeal,
  WaBroadcast,
  WaAutomation,
  WaFlow,
  WaAiConfig,
} from "@/db";
