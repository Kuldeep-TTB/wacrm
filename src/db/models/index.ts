import User from "./User";
import WaAccount from "./WaAccount";
import WaProfile from "./WaProfile";
import WaAccountInvitation from "./WaAccountInvitation";
import WaMemberPresence from "./WaMemberPresence";
import WaContact from "./WaContact";
import WaTag from "./WaTag";
import WaContactTag from "./WaContactTag";
import WaCustomField from "./WaCustomField";
import WaContactCustomValue from "./WaContactCustomValue";
import WaContactNote from "./WaContactNote";
import WaConversation from "./WaConversation";
import WaMessage from "./WaMessage";
import WaMessageReaction from "./WaMessageReaction";
import WaPendingMessageStatus from "./WaPendingMessageStatus";
import WaQuickReply from "./WaQuickReply";
import WaWhatsappConfig from "./WaWhatsappConfig";
import WaMessageTemplate from "./WaMessageTemplate";
import WaPipeline from "./WaPipeline";
import WaPipelineStage from "./WaPipelineStage";
import WaDeal from "./WaDeal";
import WaBroadcast from "./WaBroadcast";
import WaBroadcastRecipient from "./WaBroadcastRecipient";
import WaAutomation from "./WaAutomation";
import WaAutomationStep from "./WaAutomationStep";
import WaAutomationLog from "./WaAutomationLog";
import WaAutomationPendingExecution from "./WaAutomationPendingExecution";
import WaFlow from "./WaFlow";
import WaFlowNode from "./WaFlowNode";
import WaFlowRun from "./WaFlowRun";
import WaFlowRunEvent from "./WaFlowRunEvent";
import WaApiKey from "./WaApiKey";
import WaNotification from "./WaNotification";
import WaWebhookEndpoint from "./WaWebhookEndpoint";
import WaAiConfig from "./WaAiConfig";
import WaAiKnowledgeDocument from "./WaAiKnowledgeDocument";
import WaAiKnowledgeChunk from "./WaAiKnowledgeChunk";
import WaAiUsageLog from "./WaAiUsageLog";

let associationsDefined = false;

function defineAssociations() {
  if (associationsDefined) return;
  associationsDefined = true;

  // Aliases targeting the same model (User) must be unique across the app —
  // Sequelize registers inverse associations on User and rejects duplicates.
  WaAccount.belongsTo(User, { foreignKey: "owner_user_id", as: "owner" });
  WaProfile.belongsTo(User, { foreignKey: "user_id", as: "user" });
  WaProfile.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });

  WaContact.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });
  WaContact.belongsTo(User, { foreignKey: "user_id", as: "contactOwner" });
  WaContact.hasMany(WaConversation, { foreignKey: "contact_id", as: "conversations" });
  WaContact.hasMany(WaContactTag, { foreignKey: "contact_id", as: "contact_tags" });

  WaConversation.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });
  WaConversation.belongsTo(WaContact, { foreignKey: "contact_id", as: "contact" });
  WaConversation.hasMany(WaMessage, { foreignKey: "conversation_id", as: "messages" });

  WaMessage.belongsTo(WaConversation, {
    foreignKey: "conversation_id",
    as: "conversation",
  });

  WaTag.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });
  WaContactTag.belongsTo(WaContact, { foreignKey: "contact_id", as: "contact" });
  // Alias matches PostgREST `contact_tags(tags(*))`.
  WaContactTag.belongsTo(WaTag, { foreignKey: "tag_id", as: "tags" });

  WaPipeline.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });
  WaPipeline.hasMany(WaPipelineStage, { foreignKey: "pipeline_id", as: "stages" });
  WaPipelineStage.belongsTo(WaPipeline, { foreignKey: "pipeline_id", as: "pipeline" });

  WaDeal.belongsTo(WaPipeline, { foreignKey: "pipeline_id", as: "pipeline" });
  WaDeal.belongsTo(WaPipelineStage, { foreignKey: "stage_id", as: "stage" });
  WaDeal.belongsTo(WaContact, { foreignKey: "contact_id", as: "contact" });
  WaDeal.belongsTo(WaProfile, { foreignKey: "assigned_to", as: "assignee" });

  WaBroadcast.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });
  WaBroadcast.hasMany(WaBroadcastRecipient, {
    foreignKey: "broadcast_id",
    as: "recipients",
  });
  WaBroadcastRecipient.belongsTo(WaBroadcast, {
    foreignKey: "broadcast_id",
    as: "broadcasts",
  });
  WaBroadcastRecipient.belongsTo(WaContact, {
    foreignKey: "contact_id",
    as: "contact",
  });

  WaWhatsappConfig.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });

  WaAutomation.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });
  WaAutomation.hasMany(WaAutomationStep, {
    foreignKey: "automation_id",
    as: "steps",
  });
  WaAutomationLog.belongsTo(WaAutomation, {
    foreignKey: "automation_id",
    as: "automation",
  });
  WaAutomationLog.belongsTo(WaContact, {
    foreignKey: "contact_id",
    as: "contact",
  });

  WaFlow.belongsTo(WaAccount, { foreignKey: "account_id", as: "account" });
  WaFlow.hasMany(WaFlowNode, { foreignKey: "flow_id", as: "nodes" });
  WaFlowRun.belongsTo(WaFlow, { foreignKey: "flow_id", as: "flow" });

  WaAiKnowledgeDocument.belongsTo(WaAccount, {
    foreignKey: "account_id",
    as: "account",
  });
  WaAiKnowledgeDocument.hasMany(WaAiKnowledgeChunk, {
    foreignKey: "document_id",
    as: "chunks",
  });
}

export function initModels() {
  defineAssociations();
}

export {
  User,
  WaAccount,
  WaProfile,
  WaAccountInvitation,
  WaMemberPresence,
  WaContact,
  WaTag,
  WaContactTag,
  WaCustomField,
  WaContactCustomValue,
  WaContactNote,
  WaConversation,
  WaMessage,
  WaMessageReaction,
  WaPendingMessageStatus,
  WaQuickReply,
  WaWhatsappConfig,
  WaMessageTemplate,
  WaPipeline,
  WaPipelineStage,
  WaDeal,
  WaBroadcast,
  WaBroadcastRecipient,
  WaAutomation,
  WaAutomationStep,
  WaAutomationLog,
  WaAutomationPendingExecution,
  WaFlow,
  WaFlowNode,
  WaFlowRun,
  WaFlowRunEvent,
  WaApiKey,
  WaNotification,
  WaWebhookEndpoint,
  WaAiConfig,
  WaAiKnowledgeDocument,
  WaAiKnowledgeChunk,
  WaAiUsageLog,
};