import type { QueryInterface } from "sequelize";
import { DataTypes } from "sequelize";

const ts = () => ({
  created_at: {
    type: DataTypes.DATE(3),
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  updated_at: {
    type: DataTypes.DATE(3),
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
});

const uuidPk = () => ({
  id: {
    type: DataTypes.CHAR(36),
    primaryKey: true,
    allowNull: false,
  },
});

const userId = (nullable = false) => ({
  type: DataTypes.INTEGER.UNSIGNED,
  allowNull: nullable,
  references: { model: "users", key: "id" },
  onUpdate: "CASCADE",
  onDelete: nullable ? "SET NULL" : "RESTRICT",
});

const accountId = () => ({
  type: DataTypes.CHAR(36),
  allowNull: false,
  references: { model: "wa_accounts", key: "id" },
  onUpdate: "CASCADE",
  onDelete: "CASCADE",
});

export async function up(queryInterface: QueryInterface) {
    const qi = queryInterface;

    await qi.createTable("wa_accounts", {
      ...uuidPk(),
      name: { type: DataTypes.TEXT, allowNull: false },
      owner_user_id: userId(false),
      default_currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: "USD",
      },
      reply_target_minutes: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 5,
      },
      ...ts(),
    });
    await qi.addIndex("wa_accounts", ["owner_user_id"], {
      unique: true,
      name: "wa_accounts_owner_user_id_unique",
    });

    await qi.createTable("wa_profiles", {
      ...uuidPk(),
      user_id: { ...userId(false), unique: true },
      full_name: { type: DataTypes.STRING(512), allowNull: false },
      email: { type: DataTypes.STRING(512), allowNull: false },
      avatar_url: { type: DataTypes.TEXT, allowNull: true },
      role: {
        type: DataTypes.STRING(64),
        allowNull: false,
        defaultValue: "user",
      },
      beta_features: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      account_id: accountId(),
      account_role: {
        type: DataTypes.ENUM("owner", "admin", "agent", "viewer"),
        allowNull: false,
      },
      ...ts(),
    });
    await qi.addIndex("wa_profiles", ["account_id", "account_role"], {
      name: "wa_profiles_account_id_account_role",
    });

    await qi.createTable("wa_account_invitations", {
      ...uuidPk(),
      account_id: accountId(),
      token_hash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
      role: {
        type: DataTypes.ENUM("admin", "agent", "viewer"),
        allowNull: false,
      },
      created_by_user_id: userId(true),
      label: { type: DataTypes.TEXT, allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      expires_at: { type: DataTypes.DATE(3), allowNull: false },
      accepted_at: { type: DataTypes.DATE(3), allowNull: true },
      accepted_by_user_id: userId(true),
    });
    await qi.addIndex("wa_account_invitations", ["account_id", "expires_at"], {
      name: "wa_account_invitations_account_pending",
    });

    await qi.createTable("wa_member_presence", {
      user_id: { ...userId(false), primaryKey: true },
      account_id: accountId(),
      status: {
        type: DataTypes.ENUM("online", "away"),
        allowNull: false,
        defaultValue: "online",
      },
      last_seen_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      ...ts(),
    });
    await qi.addIndex("wa_member_presence", ["account_id"], {
      name: "wa_member_presence_account_id",
    });

    await qi.createTable("wa_contacts", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      phone: { type: DataTypes.TEXT, allowNull: false },
      phone_normalized: { type: DataTypes.STRING(32), allowNull: true },
      name: { type: DataTypes.TEXT, allowNull: true },
      email: { type: DataTypes.TEXT, allowNull: true },
      company: { type: DataTypes.TEXT, allowNull: true },
      avatar_url: { type: DataTypes.TEXT, allowNull: true },
      wa_user_id: { type: DataTypes.STRING(255), allowNull: true },
      wa_parent_user_id: { type: DataTypes.STRING(255), allowNull: true },
      wa_username: { type: DataTypes.STRING(255), allowNull: true },
      referral_source: { type: DataTypes.JSON, allowNull: true },
      referral_received_at: { type: DataTypes.DATE(3), allowNull: true },
      ...ts(),
    });
    await qi.addIndex("wa_contacts", ["account_id"], {
      name: "wa_contacts_account_id",
    });
    await qi.addIndex("wa_contacts", ["account_id", "phone_normalized"], {
      unique: true,
      name: "wa_contacts_account_phone_normalized_unique",
    });
    await qi.addIndex("wa_contacts", ["account_id", "wa_user_id"], {
      unique: true,
      name: "wa_contacts_account_wa_user_id_unique",
    });
    await qi.addIndex("wa_contacts", ["account_id", "referral_received_at"], {
      name: "wa_contacts_account_referral_received",
    });

    await qi.createTable("wa_tags", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      name: { type: DataTypes.TEXT, allowNull: false },
      color: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "#3b82f6",
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_tags", ["account_id"], { name: "wa_tags_account_id" });

    await qi.createTable("wa_contact_tags", {
      ...uuidPk(),
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      tag_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_tags", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_contact_tags", ["contact_id", "tag_id"], {
      unique: true,
      name: "wa_contact_tags_contact_tag_unique",
    });

    await qi.createTable("wa_custom_fields", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      field_name: { type: DataTypes.TEXT, allowNull: false },
      field_type: {
        type: DataTypes.STRING(64),
        allowNull: false,
        defaultValue: "text",
      },
      field_options: { type: DataTypes.JSON, allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_custom_fields", ["account_id"], {
      name: "wa_custom_fields_account_id",
    });

    await qi.createTable("wa_contact_custom_values", {
      ...uuidPk(),
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      custom_field_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_custom_fields", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      value: { type: DataTypes.TEXT, allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex(
      "wa_contact_custom_values",
      ["contact_id", "custom_field_id"],
      {
        unique: true,
        name: "wa_contact_custom_values_contact_field_unique",
      },
    );

    await qi.createTable("wa_contact_notes", {
      ...uuidPk(),
      account_id: accountId(),
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      user_id: userId(false),
      note_text: { type: DataTypes.TEXT, allowNull: false },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_contact_notes", ["account_id"], {
      name: "wa_contact_notes_account_id",
    });

    await qi.createTable("wa_conversations", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      status: {
        type: DataTypes.ENUM("open", "pending", "closed"),
        allowNull: false,
        defaultValue: "open",
      },
      assigned_agent_id: userId(true),
      last_message_text: { type: DataTypes.TEXT, allowNull: true },
      last_message_at: { type: DataTypes.DATE(3), allowNull: true },
      unread_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      ai_autoreply_disabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      ai_reply_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      ai_handoff_summary: { type: DataTypes.TEXT, allowNull: true },
      first_inbound_at: { type: DataTypes.DATE(3), allowNull: true },
      last_inbound_at: { type: DataTypes.DATE(3), allowNull: true },
      last_reply_at: { type: DataTypes.DATE(3), allowNull: true },
      closed_at: { type: DataTypes.DATE(3), allowNull: true },
      ...ts(),
    });
    await qi.addIndex("wa_conversations", ["account_id"], {
      name: "wa_conversations_account_id",
    });
    await qi.addIndex("wa_conversations", ["contact_id"], {
      name: "wa_conversations_contact_id",
    });
    await qi.addIndex("wa_conversations", ["account_id", "created_at"], {
      name: "wa_conversations_account_created",
    });

    await qi.createTable("wa_messages", {
      ...uuidPk(),
      conversation_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_conversations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      sender_type: {
        type: DataTypes.ENUM("customer", "agent", "bot"),
        allowNull: false,
      },
      sender_id: userId(true),
      content_type: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "text",
      },
      content_text: { type: DataTypes.TEXT, allowNull: true },
      media_url: { type: DataTypes.TEXT, allowNull: true },
      media_type: { type: DataTypes.TEXT, allowNull: true },
      template_name: { type: DataTypes.TEXT, allowNull: true },
      message_id: { type: DataTypes.STRING(255), allowNull: true },
      status: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "sent",
      },
      error_code: { type: DataTypes.INTEGER, allowNull: true },
      error_title: { type: DataTypes.TEXT, allowNull: true },
      error_details: { type: DataTypes.TEXT, allowNull: true },
      failure_reason: { type: DataTypes.TEXT, allowNull: true },
      interactive_reply_id: { type: DataTypes.TEXT, allowNull: true },
      interactive_payload: { type: DataTypes.JSON, allowNull: true },
      unsupported_reason: { type: DataTypes.TEXT, allowNull: true },
      reply_to_message_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_messages", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      ai_generated: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_messages", ["conversation_id"], {
      name: "wa_messages_conversation_id",
    });
    await qi.addIndex("wa_messages", ["message_id"], {
      name: "wa_messages_message_id",
    });
    await qi.addIndex("wa_messages", ["conversation_id", "created_at"], {
      name: "wa_messages_conversation_created",
    });

    await qi.createTable("wa_message_reactions", {
      ...uuidPk(),
      message_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_messages", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      conversation_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_conversations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      actor_type: {
        type: DataTypes.ENUM("customer", "agent"),
        allowNull: false,
      },
      actor_id: userId(true),
      emoji: { type: DataTypes.STRING(32), allowNull: false },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_message_reactions", ["conversation_id"], {
      name: "wa_message_reactions_conversation_id",
    });
    await qi.addIndex("wa_message_reactions", ["message_id"], {
      name: "wa_message_reactions_message_id",
    });
    await qi.addIndex(
      "wa_message_reactions",
      ["message_id", "actor_type", "actor_id"],
      {
        unique: true,
        name: "wa_message_reactions_actor_unique",
      },
    );

    await qi.createTable("wa_pending_message_statuses", {
      ...uuidPk(),
      account_id: accountId(),
      wamid: { type: DataTypes.STRING(255), allowNull: false },
      status: { type: DataTypes.STRING(32), allowNull: false },
      error_code: { type: DataTypes.INTEGER, allowNull: true },
      error_title: { type: DataTypes.TEXT, allowNull: true },
      error_details: { type: DataTypes.TEXT, allowNull: true },
      status_at: { type: DataTypes.DATE(3), allowNull: true },
      payload: { type: DataTypes.JSON, allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex(
      "wa_pending_message_statuses",
      ["account_id", "wamid", "status"],
      {
        unique: true,
        name: "wa_pending_message_statuses_account_wamid_status",
      },
    );
    await qi.addIndex("wa_pending_message_statuses", ["created_at"], {
      name: "wa_pending_message_statuses_created_at",
    });

    await qi.createTable("wa_quick_replies", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      title: { type: DataTypes.TEXT, allowNull: false },
      kind: {
        type: DataTypes.ENUM("text", "interactive"),
        allowNull: false,
        defaultValue: "text",
      },
      content_text: { type: DataTypes.TEXT, allowNull: true },
      interactive_payload: { type: DataTypes.JSON, allowNull: true },
      ...ts(),
    });
    await qi.addIndex("wa_quick_replies", ["account_id"], {
      name: "wa_quick_replies_account_id",
    });

    await qi.createTable("wa_whatsapp_config", {
      ...uuidPk(),
      account_id: { ...accountId(), unique: true },
      user_id: userId(false),
      phone_number_id: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      waba_id: { type: DataTypes.STRING(255), allowNull: true },
      access_token: { type: DataTypes.TEXT, allowNull: false },
      verify_token: { type: DataTypes.TEXT, allowNull: true },
      status: {
        type: DataTypes.ENUM("connected", "disconnected"),
        allowNull: false,
        defaultValue: "disconnected",
      },
      connected_at: { type: DataTypes.DATE(3), allowNull: true },
      registered_at: { type: DataTypes.DATE(3), allowNull: true },
      subscribed_apps_at: { type: DataTypes.DATE(3), allowNull: true },
      last_registration_error: { type: DataTypes.TEXT, allowNull: true },
      is_registered: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      registration_pin_encrypted: { type: DataTypes.TEXT, allowNull: true },
      mirror_inbound_media: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      app_secret_binding: { type: DataTypes.TEXT, allowNull: true },
      ...ts(),
    });

    await qi.createTable("wa_message_templates", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      name: { type: DataTypes.STRING(512), allowNull: false },
      category: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "Marketing",
      },
      language: { type: DataTypes.STRING(16), allowNull: true, defaultValue: "en_US" },
      header_type: { type: DataTypes.STRING(32), allowNull: true },
      header_content: { type: DataTypes.TEXT, allowNull: true },
      header_handle: { type: DataTypes.TEXT, allowNull: true },
      header_media_url: { type: DataTypes.TEXT, allowNull: true },
      body_text: { type: DataTypes.TEXT, allowNull: false },
      footer_text: { type: DataTypes.TEXT, allowNull: true },
      buttons: { type: DataTypes.JSON, allowNull: true },
      sample_values: { type: DataTypes.JSON, allowNull: true },
      status: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "DRAFT",
      },
      meta_template_id: { type: DataTypes.STRING(255), allowNull: true },
      meta_id: { type: DataTypes.STRING(255), allowNull: true },
      meta_status: { type: DataTypes.STRING(64), allowNull: true },
      rejection_reason: { type: DataTypes.TEXT, allowNull: true },
      quality_score: { type: DataTypes.STRING(16), allowNull: true },
      submission_error: { type: DataTypes.TEXT, allowNull: true },
      last_submitted_at: { type: DataTypes.DATE(3), allowNull: true },
      ...ts(),
    });
    await qi.addIndex("wa_message_templates", ["account_id"], {
      name: "wa_message_templates_account_id",
    });
    await qi.addIndex("wa_message_templates", ["account_id", "name", "language"], {
      unique: true,
      name: "wa_message_templates_account_name_language",
    });

    await qi.createTable("wa_pipelines", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      name: { type: DataTypes.TEXT, allowNull: false },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_pipelines", ["account_id"], {
      name: "wa_pipelines_account_id",
    });

    await qi.createTable("wa_pipeline_stages", {
      ...uuidPk(),
      pipeline_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_pipelines", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      name: { type: DataTypes.TEXT, allowNull: false },
      position: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      color: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "#3b82f6",
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_pipeline_stages", ["pipeline_id"], {
      name: "wa_pipeline_stages_pipeline_id",
    });

    await qi.createTable("wa_deals", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      pipeline_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_pipelines", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      stage_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_pipeline_stages", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      conversation_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_conversations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      title: { type: DataTypes.TEXT, allowNull: false },
      value: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      currency: { type: DataTypes.STRING(3), allowNull: true, defaultValue: "USD" },
      notes: { type: DataTypes.TEXT, allowNull: true },
      expected_close_date: { type: DataTypes.DATEONLY, allowNull: true },
      status: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "active",
      },
      closed_at: { type: DataTypes.DATE(3), allowNull: true },
      ...ts(),
    });
    await qi.addIndex("wa_deals", ["account_id"], { name: "wa_deals_account_id" });
    await qi.addIndex("wa_deals", ["pipeline_id"], { name: "wa_deals_pipeline_id" });

    await qi.createTable("wa_broadcasts", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      name: { type: DataTypes.TEXT, allowNull: false },
      template_name: { type: DataTypes.TEXT, allowNull: false },
      template_language: {
        type: DataTypes.STRING(16),
        allowNull: false,
        defaultValue: "en_US",
      },
      template_variables: { type: DataTypes.JSON, allowNull: true },
      audience_filter: { type: DataTypes.JSON, allowNull: true },
      params: { type: DataTypes.JSON, allowNull: true },
      scheduled_at: { type: DataTypes.DATE(3), allowNull: true },
      status: {
        type: DataTypes.ENUM("draft", "scheduled", "sending", "sent", "failed"),
        allowNull: false,
        defaultValue: "draft",
      },
      total_recipients: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      sent_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      delivered_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      read_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      replied_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      failed_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      delivery_locked_at: { type: DataTypes.DATE(3), allowNull: true },
      delivery_lease_until: { type: DataTypes.DATE(3), allowNull: true },
      ...ts(),
    });
    await qi.addIndex("wa_broadcasts", ["account_id"], {
      name: "wa_broadcasts_account_id",
    });

    await qi.createTable("wa_broadcast_recipients", {
      ...uuidPk(),
      broadcast_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_broadcasts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      status: {
        type: DataTypes.ENUM(
          "pending",
          "sent",
          "delivered",
          "read",
          "replied",
          "failed",
        ),
        allowNull: false,
        defaultValue: "pending",
      },
      whatsapp_message_id: { type: DataTypes.STRING(255), allowNull: true },
      wamid: { type: DataTypes.STRING(255), allowNull: true },
      template_params: { type: DataTypes.JSON, allowNull: true },
      sent_at: { type: DataTypes.DATE(3), allowNull: true },
      delivered_at: { type: DataTypes.DATE(3), allowNull: true },
      read_at: { type: DataTypes.DATE(3), allowNull: true },
      replied_at: { type: DataTypes.DATE(3), allowNull: true },
      error_message: { type: DataTypes.TEXT, allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_broadcast_recipients", ["broadcast_id"], {
      name: "wa_broadcast_recipients_broadcast_id",
    });
    await qi.addIndex("wa_broadcast_recipients", ["broadcast_id", "status"], {
      name: "wa_broadcast_recipients_broadcast_status",
    });
    await qi.addIndex("wa_broadcast_recipients", ["whatsapp_message_id"], {
      unique: true,
      name: "wa_broadcast_recipients_wamid_unique",
    });

    await qi.createTable("wa_automations", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      name: { type: DataTypes.TEXT, allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      trigger_type: { type: DataTypes.STRING(64), allowNull: false },
      trigger_config: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      execution_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      last_executed_at: { type: DataTypes.DATE(3), allowNull: true },
      ...ts(),
    });
    await qi.addIndex("wa_automations", ["account_id"], {
      name: "wa_automations_account_id",
    });

    await qi.createTable("wa_automation_steps", {
      ...uuidPk(),
      automation_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_automations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      parent_step_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_automation_steps", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      branch: { type: DataTypes.ENUM("yes", "no"), allowNull: true },
      step_type: { type: DataTypes.STRING(64), allowNull: false },
      step_config: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      position: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_automation_steps", ["automation_id", "position"], {
      name: "wa_automation_steps_automation_position",
    });

    await qi.createTable("wa_automation_logs", {
      ...uuidPk(),
      account_id: accountId(),
      automation_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_automations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      user_id: userId(false),
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      trigger_event: { type: DataTypes.TEXT, allowNull: false },
      steps_executed: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      status: {
        type: DataTypes.ENUM("success", "partial", "failed"),
        allowNull: false,
      },
      error_message: { type: DataTypes.TEXT, allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_automation_logs", ["account_id"], {
      name: "wa_automation_logs_account_id",
    });

    await qi.createTable("wa_automation_pending_executions", {
      ...uuidPk(),
      account_id: accountId(),
      automation_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_automations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      user_id: userId(false),
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      log_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_automation_logs", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      parent_step_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_automation_steps", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      branch: { type: DataTypes.ENUM("yes", "no"), allowNull: true },
      next_step_position: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      context: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      status: {
        type: DataTypes.ENUM(
          "pending",
          "running",
          "done",
          "failed",
          "awaiting_reply",
          "expired",
          "superseded",
        ),
        allowNull: false,
        defaultValue: "pending",
      },
      run_at: { type: DataTypes.DATE(3), allowNull: false },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_automation_pending_executions", ["account_id"], {
      name: "wa_automation_pending_account_id",
    });
    await qi.addIndex("wa_automation_pending_executions", ["run_at"], {
      name: "wa_automation_pending_run_at",
    });
    await qi.addIndex(
      "wa_automation_pending_executions",
      ["account_id", "contact_id"],
      { name: "wa_automation_pending_awaiting_reply" },
    );

    await qi.createTable("wa_flows", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      name: { type: DataTypes.TEXT, allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      status: {
        type: DataTypes.ENUM("draft", "active", "archived"),
        allowNull: false,
        defaultValue: "draft",
      },
      trigger_type: {
        type: DataTypes.ENUM("keyword", "first_inbound_message", "manual"),
        allowNull: false,
      },
      trigger_config: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      entry_node_id: { type: DataTypes.STRING(255), allowNull: true },
      fallback_policy: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {
          on_unknown_reply: "reprompt",
          max_reprompts: 2,
          on_timeout_hours: 24,
          on_exhaust: "handoff",
        },
      },
      execution_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      last_executed_at: { type: DataTypes.DATE(3), allowNull: true },
      ...ts(),
    });
    await qi.addIndex("wa_flows", ["account_id"], { name: "wa_flows_account_id" });

    await qi.createTable("wa_flow_nodes", {
      ...uuidPk(),
      flow_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_flows", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      node_key: { type: DataTypes.STRING(255), allowNull: false },
      node_type: { type: DataTypes.STRING(64), allowNull: false },
      config: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      position_x: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      position_y: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_flow_nodes", ["flow_id", "node_key"], {
      unique: true,
      name: "wa_flow_nodes_flow_node_key_unique",
    });

    await qi.createTable("wa_flow_runs", {
      ...uuidPk(),
      account_id: accountId(),
      flow_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_flows", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      user_id: userId(false),
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      conversation_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_conversations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      status: {
        type: DataTypes.ENUM(
          "active",
          "completed",
          "handed_off",
          "timed_out",
          "paused_by_agent",
          "failed",
        ),
        allowNull: false,
        defaultValue: "active",
      },
      current_node_key: { type: DataTypes.STRING(255), allowNull: true },
      last_prompt_message_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_messages", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      vars: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      reprompt_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      started_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      last_advanced_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      ended_at: { type: DataTypes.DATE(3), allowNull: true },
      end_reason: { type: DataTypes.TEXT, allowNull: true },
    });
    await qi.addIndex("wa_flow_runs", ["account_id"], {
      name: "wa_flow_runs_account_id",
    });
    await qi.addIndex("wa_flow_runs", ["account_id", "contact_id", "status"], {
      name: "wa_flow_runs_active_contact",
    });

    await qi.createTable("wa_flow_run_events", {
      ...uuidPk(),
      flow_run_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_flow_runs", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      event_type: { type: DataTypes.STRING(64), allowNull: false },
      node_key: { type: DataTypes.STRING(255), allowNull: true },
      payload: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_flow_run_events", ["flow_run_id", "event_type"], {
      name: "wa_flow_run_events_run_type",
    });

    await qi.createTable("wa_api_keys", {
      ...uuidPk(),
      account_id: accountId(),
      created_by: userId(true),
      name: { type: DataTypes.TEXT, allowNull: false },
      key_prefix: { type: DataTypes.STRING(64), allowNull: false },
      key_hash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
      scopes: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      last_used_at: { type: DataTypes.DATE(3), allowNull: true },
      expires_at: { type: DataTypes.DATE(3), allowNull: true },
      revoked_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_api_keys", ["account_id"], {
      name: "wa_api_keys_account_id",
    });

    await qi.createTable("wa_notifications", {
      ...uuidPk(),
      account_id: accountId(),
      user_id: userId(false),
      type: {
        type: DataTypes.STRING(64),
        allowNull: false,
        defaultValue: "conversation_assigned",
      },
      conversation_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_conversations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      contact_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_contacts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      actor_user_id: userId(true),
      title: { type: DataTypes.TEXT, allowNull: false },
      body: { type: DataTypes.TEXT, allowNull: true },
      read_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_notifications", ["user_id", "created_at"], {
      name: "wa_notifications_user_created",
    });

    await qi.createTable("wa_webhook_endpoints", {
      ...uuidPk(),
      account_id: accountId(),
      created_by: userId(true),
      url: { type: DataTypes.TEXT, allowNull: false },
      secret: { type: DataTypes.TEXT, allowNull: false },
      events: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      last_delivery_at: { type: DataTypes.DATE(3), allowNull: true },
      failure_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_webhook_endpoints", ["account_id"], {
      name: "wa_webhook_endpoints_account_id",
    });

    await qi.createTable("wa_ai_configs", {
      ...uuidPk(),
      account_id: { ...accountId(), unique: true },
      created_by: userId(true),
      provider: {
        type: DataTypes.ENUM("openai", "anthropic", "openai_compatible"),
        allowNull: false,
      },
      model: { type: DataTypes.STRING(128), allowNull: false },
      base_url: { type: DataTypes.TEXT, allowNull: true },
      api_key: { type: DataTypes.TEXT, allowNull: false },
      embeddings_api_key: { type: DataTypes.TEXT, allowNull: true },
      system_prompt: { type: DataTypes.TEXT, allowNull: true },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      auto_reply_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      auto_reply_max_per_conversation: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 3,
      },
      handoff_agent_id: userId(true),
      ...ts(),
    });

    await qi.createTable("wa_ai_knowledge_documents", {
      ...uuidPk(),
      account_id: accountId(),
      created_by: userId(true),
      title: { type: DataTypes.TEXT, allowNull: false },
      content: { type: DataTypes.TEXT, allowNull: false },
      ...ts(),
    });
    await qi.addIndex("wa_ai_knowledge_documents", ["account_id"], {
      name: "wa_ai_knowledge_documents_account_id",
    });

    await qi.createTable("wa_ai_knowledge_chunks", {
      ...uuidPk(),
      document_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: { model: "wa_ai_knowledge_documents", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      account_id: accountId(),
      chunk_index: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      content: { type: DataTypes.TEXT, allowNull: false },
      embedding: { type: DataTypes.JSON, allowNull: true },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_ai_knowledge_chunks", ["account_id"], {
      name: "wa_ai_knowledge_chunks_account_id",
    });
    await qi.addIndex("wa_ai_knowledge_chunks", ["document_id"], {
      name: "wa_ai_knowledge_chunks_document_id",
    });
    await qi.sequelize.query(
      "ALTER TABLE wa_ai_knowledge_chunks ADD FULLTEXT INDEX wa_ai_knowledge_chunks_content_fts (content)",
    );

    await qi.createTable("wa_ai_usage_log", {
      ...uuidPk(),
      account_id: accountId(),
      conversation_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: { model: "wa_conversations", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      mode: {
        type: DataTypes.ENUM("auto_reply", "draft"),
        allowNull: false,
      },
      provider: {
        type: DataTypes.ENUM("openai", "anthropic", "openai_compatible"),
        allowNull: false,
      },
      model: { type: DataTypes.STRING(128), allowNull: false },
      prompt_tokens: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      completion_tokens: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      total_tokens: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    });
    await qi.addIndex("wa_ai_usage_log", ["account_id", "created_at"], {
      name: "wa_ai_usage_log_account_created",
    });
}

export async function down(queryInterface: QueryInterface) {
    const tables = [
      "wa_ai_usage_log",
      "wa_ai_knowledge_chunks",
      "wa_ai_knowledge_documents",
      "wa_ai_configs",
      "wa_webhook_endpoints",
      "wa_notifications",
      "wa_api_keys",
      "wa_flow_run_events",
      "wa_flow_runs",
      "wa_flow_nodes",
      "wa_flows",
      "wa_automation_pending_executions",
      "wa_automation_logs",
      "wa_automation_steps",
      "wa_automations",
      "wa_broadcast_recipients",
      "wa_broadcasts",
      "wa_deals",
      "wa_pipeline_stages",
      "wa_pipelines",
      "wa_message_templates",
      "wa_whatsapp_config",
      "wa_quick_replies",
      "wa_pending_message_statuses",
      "wa_message_reactions",
      "wa_messages",
      "wa_conversations",
      "wa_contact_notes",
      "wa_contact_custom_values",
      "wa_custom_fields",
      "wa_contact_tags",
      "wa_tags",
      "wa_contacts",
      "wa_member_presence",
      "wa_account_invitations",
      "wa_profiles",
      "wa_accounts",
    ];
    for (const table of tables) {
      await queryInterface.dropTable(table);
    }
}