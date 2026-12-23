import type { Model, ModelStatic } from "sequelize";

import WaAccount from "@/db/models/WaAccount";
import WaProfile from "@/db/models/WaProfile";
import WaAccountInvitation from "@/db/models/WaAccountInvitation";
import WaMemberPresence from "@/db/models/WaMemberPresence";
import WaContact from "@/db/models/WaContact";
import WaTag from "@/db/models/WaTag";
import WaContactTag from "@/db/models/WaContactTag";
import WaCustomField from "@/db/models/WaCustomField";
import WaContactCustomValue from "@/db/models/WaContactCustomValue";
import WaContactNote from "@/db/models/WaContactNote";
import WaConversation from "@/db/models/WaConversation";
import WaMessage from "@/db/models/WaMessage";
import WaMessageReaction from "@/db/models/WaMessageReaction";
import WaPendingMessageStatus from "@/db/models/WaPendingMessageStatus";
import WaQuickReply from "@/db/models/WaQuickReply";
import WaWhatsappConfig from "@/db/models/WaWhatsappConfig";
import WaMessageTemplate from "@/db/models/WaMessageTemplate";
import WaPipeline from "@/db/models/WaPipeline";
import WaPipelineStage from "@/db/models/WaPipelineStage";
import WaDeal from "@/db/models/WaDeal";
import WaBroadcast from "@/db/models/WaBroadcast";
import WaBroadcastRecipient from "@/db/models/WaBroadcastRecipient";
import WaAutomation from "@/db/models/WaAutomation";
import WaAutomationStep from "@/db/models/WaAutomationStep";
import WaAutomationLog from "@/db/models/WaAutomationLog";
import WaAutomationPendingExecution from "@/db/models/WaAutomationPendingExecution";
import WaFlow from "@/db/models/WaFlow";
import WaFlowNode from "@/db/models/WaFlowNode";
import WaFlowRun from "@/db/models/WaFlowRun";
import WaFlowRunEvent from "@/db/models/WaFlowRunEvent";
import WaApiKey from "@/db/models/WaApiKey";
import WaNotification from "@/db/models/WaNotification";
import WaWebhookEndpoint from "@/db/models/WaWebhookEndpoint";
import WaAiConfig from "@/db/models/WaAiConfig";
import WaAiKnowledgeDocument from "@/db/models/WaAiKnowledgeDocument";
import WaAiKnowledgeChunk from "@/db/models/WaAiKnowledgeChunk";
import WaAiUsageLog from "@/db/models/WaAiUsageLog";
import User from "@/db/models/User";

// Legacy Supabase table names → wa_* models
export const TABLE_MAP: Record<string, ModelStatic<Model>> = {
  users: User,
  accounts: WaAccount,
  profiles: WaProfile,
  account_invitations: WaAccountInvitation,
  member_presence: WaMemberPresence,
  contacts: WaContact,
  tags: WaTag,
  contact_tags: WaContactTag,
  custom_fields: WaCustomField,
  contact_custom_values: WaContactCustomValue,
  contact_notes: WaContactNote,
  conversations: WaConversation,
  messages: WaMessage,
  message_reactions: WaMessageReaction,
  pending_message_statuses: WaPendingMessageStatus,
  quick_replies: WaQuickReply,
  whatsapp_config: WaWhatsappConfig,
  message_templates: WaMessageTemplate,
  pipelines: WaPipeline,
  pipeline_stages: WaPipelineStage,
  deals: WaDeal,
  broadcasts: WaBroadcast,
  broadcast_recipients: WaBroadcastRecipient,
  automations: WaAutomation,
  automation_steps: WaAutomationStep,
  automation_logs: WaAutomationLog,
  automation_pending_executions: WaAutomationPendingExecution,
  flows: WaFlow,
  flow_nodes: WaFlowNode,
  flow_runs: WaFlowRun,
  flow_run_events: WaFlowRunEvent,
  api_keys: WaApiKey,
  notifications: WaNotification,
  webhook_endpoints: WaWebhookEndpoint,
  ai_configs: WaAiConfig,
  ai_knowledge_documents: WaAiKnowledgeDocument,
  ai_knowledge_chunks: WaAiKnowledgeChunk,
  ai_usage_log: WaAiUsageLog,
  // also allow wa_ prefixed names
  wa_accounts: WaAccount,
  wa_profiles: WaProfile,
  wa_contacts: WaContact,
  wa_conversations: WaConversation,
  wa_messages: WaMessage,
  wa_whatsapp_config: WaWhatsappConfig,
};

export function tryResolveModel(table: string): ModelStatic<Model> | null {
  return TABLE_MAP[table] ?? TABLE_MAP[`wa_${table}`] ?? null;
}

export function resolveModel(table: string): ModelStatic<Model> {
  const model = tryResolveModel(table);
  if (!model) {
    throw new Error(`Unknown table: ${table}`);
  }
  return model;
}
