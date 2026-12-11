import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, Alert } from 'react-native';
import Button from '../components/Button';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { getMessageFeed, sendMessage } from '../services/groups';
import { usePagedFeed } from '../hooks/usePagedFeed';
import FeedMore from '../components/FeedMore';
import ProfileAvatar from '../components/ProfileAvatar';
import { activeMention, insertMention, mentionedMembers, reviseMentions } from '../utils/mentions';

export default function ChatScreen({ groupId, members }) {
  const { uid, displayName } = useAuth();
  const feed = usePagedFeed(useMemo(() => getMessageFeed(groupId), [groupId]));
  const [text, setText] = useState('');
  const [mentions, setMentions] = useState([]);
  const [caret, setCaret] = useState(0);
  const [selection, setSelection] = useState();
  const [sending, setSending] = useState(false);
  const sendLock = useRef(false);
  const memberNames = useMemo(() => new Map(members.map(({ id, name }) => [id, name])), [members]);
  const range = activeMention(text, caret);
  const suggestions =
    range && !mentions.some((tag) => tag.start <= range.start && tag.end >= range.end)
      ? members
          .filter(
            (member) =>
              member.id !== uid && member.name?.toLocaleLowerCase().startsWith(range.query.toLocaleLowerCase())
          )
          .slice(0, 6)
      : [];

  function chooseMention(member) {
    const updated = insertMention(text, mentions, range, member);
    setText(updated.text);
    setMentions(updated.mentions);
    setCaret(updated.caret);
    setSelection({ start: updated.caret, end: updated.caret });
  }

  async function handleSend() {
    if (!text.trim() || sendLock.current) return;
    const toSend = text.trim();
    sendLock.current = true;
    setSending(true);
    try {
      await sendMessage({
        groupId,
        uid,
        userName: displayName,
        text: toSend,
        mentionIds: mentionedMembers(mentions, members, uid),
      });
      setText('');
      setMentions([]);
      setCaret(0);
      setSelection(undefined);
    } catch {
      Alert.alert('Envoi impossible', 'Ton message est conservé. Tu peux réessayer.');
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }

  return (
    <View style={styles.container}>
      <FlatList
        style={styles.messages}
        data={feed.items}
        inverted
        maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 30 }}
        ListFooterComponent={<FeedMore {...feed} label="Afficher les messages précédents" />}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
        renderItem={({ item }) => {
          const isMe = item.userId === uid;
          const savedName = typeof item.userName === 'string' ? item.userName.trim() : '';
          const author = (isMe ? displayName : memberNames.get(item.userId)) || savedName || 'Membre';
          return (
            <View style={[styles.bubbleRow, isMe && styles.bubbleRowMe]}>
              <ProfileAvatar uid={item.userId} size={32} />
              <View style={[styles.bubble, isMe && styles.bubbleMe]}>
                <Text style={[styles.author, isMe && styles.authorMe]}>{author}</Text>
                <Text style={[styles.text, isMe && styles.textMe]}>{item.text}</Text>
              </View>
            </View>
          );
        }}
      />
      {suggestions.length > 0 && (
        <FlatList
          style={styles.suggestions}
          keyboardShouldPersistTaps="always"
          data={suggestions}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (
            <View style={styles.suggestion}>
              <ProfileAvatar uid={item.id} size={32} />
              <Button
                variant="quiet"
                align="start"
                compact
                onPress={() => chooseMention(item)}
                label={
                  members.some(({ id, name }) => id !== item.id && name === item.name)
                    ? `${item.name} · ${item.id.slice(-4)}`
                    : item.name
                }
              />
            </View>
          )}
        />
      )}
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel="Message"
          style={styles.input}
          placeholder="Écrire un message..."
          placeholderTextColor={colors.muted}
          value={text}
          editable={!sending}
          multiline
          maxLength={2000}
          selection={selection}
          onSelectionChange={({ nativeEvent }) => {
            setCaret(nativeEvent.selection.end);
            if (selection?.end === nativeEvent.selection.end) setSelection(undefined);
          }}
          onChangeText={(next) => {
            setMentions(reviseMentions(text, next, mentions));
            setText(next);
          }}
        />
        <Button
          label="Envoyer le message"
          onPress={handleSend}
          disabled={sending || !text.trim()}
          accessibilityLabel="Envoyer le message"
          icon="send-outline"
          iconOnly
          loading={sending}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  suggestions: { flexGrow: 0, flexShrink: 1, maxHeight: 150, backgroundColor: colors.card },
  suggestion: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md },
  container: { flex: 1, minHeight: 0 },
  messages: { flex: 1, minHeight: 0 },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  bubbleRowMe: { flexDirection: 'row-reverse' },
  bubble: {
    maxWidth: '75%',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleMe: { backgroundColor: colors.primary, borderColor: colors.primary },
  author: { color: colors.muted, fontSize: 11, marginBottom: 2, fontWeight: '600' },
  authorMe: { color: colors.onPrimary },
  text: { color: colors.text, fontSize: 14 },
  textMe: { color: colors.onPrimary },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 104,
    textAlignVertical: 'top',
    backgroundColor: colors.card,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
