import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Card, GhostButton, PrimaryButton, theme } from '../components/MobileScaffold';
import { learningApi, LessonLink, LibraryCourse, LibraryLesson } from '../services/api';

const prefix = 'library-lesson-v1:';

export default function LessonLibrary() {
  const [courses, setCourses] = useState<LibraryCourse[]>([]);
  const [expanded, expand] = useState('');
  const [downloads, setDownloads] = useState<Record<string, LibraryLesson>>({});
  const [lesson, setLesson] = useState<LibraryLesson>();
  const [request, setRequest] = useState<LessonLink>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(true);

  useEffect(() => {
    AsyncStorage.getAllKeys().then(keys => AsyncStorage.getMany(keys.filter(key => key.startsWith(prefix))))
      .then(entries => {
        const saved: Record<string, LibraryLesson> = {};
        for (const [key, value] of Object.entries(entries)) {
          if (!value) continue;
          try {
            const item: LibraryLesson = JSON.parse(value);
            if (key === prefix + item.id && item.markdown && item.checkpoint && item.practice) saved[item.id] = item;
          } catch {
            setError('A download is unreadable. Download the lesson again.');
          }
        }
        setDownloads(saved);
      }).catch(() => setError('Cannot open downloads on this device.')).finally(() => setSaving(false));
  }, []);

  useEffect(() => {
    if (!loading) return;
    learningApi.courses().then(setCourses).catch(() => setFailed(true)).finally(() => setLoading(false));
  }, [loading]);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    learningApi.lesson(request.id, controller.signal).then(data => {
      if (!controller.signal.aborted) setLesson(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not load ' + request.title + '. Check your connection.');
    }).finally(() => {
      if (!controller.signal.aborted) setRequest(undefined);
    });
    return () => controller.abort();
  }, [request]);

  function open(link?: LessonLink) {
    setError('');
    const saved = link && downloads[link.id];
    if (saved || !link) setLesson(saved);
    setRequest(saved ? undefined : link);
  }

  async function toggleDownload(item: LibraryLesson) {
    setSaving(true);
    setError('');
    try {
      const copy = { ...downloads };
      if (copy[item.id]) {
        await AsyncStorage.removeItem(prefix + item.id);
        delete copy[item.id];
      } else {
        await AsyncStorage.setItem(prefix + item.id, JSON.stringify(item));
        copy[item.id] = item;
      }
      setDownloads(copy);
    } catch {
      setError('Could not update downloads. Check available storage.');
    } finally {
      setSaving(false);
    }
  }

  return <ScrollView key={lesson?.id || 'catalog'} contentContainerStyle={styles.page}>
    {(lesson || request) && <GhostButton label="Back to courses" onPress={() => open()} />}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {request ? <ActivityIndicator /> : lesson ? <>
      <Text style={styles.meta}>{lesson.course_title} · {lesson.minutes} min</Text>
      <Text style={styles.title}>{lesson.title}</Text>
      <PrimaryButton disabled={saving} label={downloads[lesson.id] ? 'Remove download' : 'Download for offline reading'}
        onPress={() => toggleDownload(lesson)} />
      <Reader lesson={lesson} open={open} />
    </> : <>
      <Text style={styles.title}>Downloads</Text>
      {!Object.keys(downloads).length && <Text style={styles.meta}>Open a lesson and download it to study offline.</Text>}
      {Object.values(downloads).map(item =>
        <GhostButton key={item.id} label={item.title} onPress={() => open(item)} />)}
      <Text style={styles.title}>Courses</Text>
      {loading && <ActivityIndicator />}
      {failed && <GhostButton label="Retry loading courses" onPress={() => { setFailed(false); setLoading(true); }} />}
      {courses.map(course => <Card key={course.id}>
        <Text style={styles.heading}>{course.title}</Text>
        <Text style={styles.body}>{course.description}</Text>
        <GhostButton label={expanded === course.id ? 'Hide lessons' : 'Browse lessons'}
          onPress={() => expand(expanded === course.id ? '' : course.id)} />
        {expanded === course.id && course.modules.map(module => <View key={module.id} style={styles.group}>
          <Text style={styles.heading}>{module.title}</Text>
          {module.lessons.map(item => <GhostButton key={item.id} label={item.title + ' · ' + item.minutes + ' min'}
            onPress={() => open(item)} />)}
        </View>)}
      </Card>)}
    </>}
  </ScrollView>;
}

function Reader({ lesson, open }: { lesson: LibraryLesson; open: (link: LessonLink) => void }) {
  const [hint, showHint] = useState(false);
  const [solution, showSolution] = useState(false);
  const [answer, choose] = useState<number>();
  const [linkError, setLinkError] = useState(false);
  const { practice, checkpoint, previous_lesson, next_lesson } = lesson;
  return <>
    {lesson.prerequisite_lessons.map(item =>
      <GhostButton key={item.id} label={'Review ' + item.title} onPress={() => open(item)} />)}
    {lesson.outcomes.map(outcome => <Text key={outcome} style={styles.body}>• {outcome}</Text>)}
    <Markdown source={lesson.markdown} />
    <Card>
      <Text style={styles.heading}>Practice</Text>
      <Markdown source={practice.task} />
      {practice.hint && (hint ? <Markdown source={practice.hint} /> :
        <GhostButton label="Show hint" onPress={() => showHint(true)} />)}
      <GhostButton label={solution ? 'Hide solution' : 'Explain solution'} onPress={() => showSolution(!solution)} />
      {solution && <Markdown source={practice.solution} />}
    </Card>
    <Card>
      <Text style={styles.heading}>Checkpoint</Text>
      <Markdown source={checkpoint.question} />
      {checkpoint.choices.map((choice, index) =>
        <GhostButton key={index} label={(answer === index ? '✓ ' : '') + choice} onPress={() => choose(index)} />)}
      {answer !== undefined && <Text style={styles.body}>
        {answer === checkpoint.correct_index ? 'Correct. ' : 'Try again. '}{checkpoint.explanation}
      </Text>}
    </Card>
    {lesson.references.map(ref => ref.url.startsWith('https://') ?
      <GhostButton key={ref.url} label={ref.title} onPress={() => Linking.openURL(ref.url).catch(() => setLinkError(true))} /> :
      <Text key={ref.url} selectable style={styles.meta}>{ref.title} · Web app {ref.url}</Text>)}
    {linkError && <Text style={styles.error}>Could not open reference.</Text>}
    {previous_lesson && <GhostButton label={'Previous · ' + previous_lesson.title} onPress={() => open(previous_lesson)} />}
    {next_lesson && <PrimaryButton label={'Next · ' + next_lesson.title} onPress={() => open(next_lesson)} />}
  </>;
}

function Markdown({ source }: { source: string }) {
  return <View style={styles.group}>{source.split(/^```[^\n]*$/m).map((block, i) =>
    i % 2 ? <ScrollView key={i} horizontal style={styles.code}>
      <Text selectable style={styles.mono}>{block.replace(/^\r?\n|\r?\n$/g, '')}</Text>
    </ScrollView> : block.trim().split(/\r?\n\r?\n/).filter(Boolean).map((p, j) =>
      <Text selectable key={i + '-' + j} style={/^#+ /.test(p) ? styles.heading : styles.body}>
        {p.replace(/^#+ /, '').split(/(`[^`\n]+`|\*\*[^*]+\*\*)/g).map((part, k) =>
          k % 2 ? part.startsWith('`') ? <Text key={k} style={styles.mono}>{part.slice(1, -1)}</Text> :
            <Text key={k} style={styles.bold}>{part.slice(2, -2)}</Text> : part)}
      </Text>)
  )}</View>;
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 64 },
  group: { gap: 12 },
  title: { fontSize: 23, fontWeight: '800', color: theme.text },
  heading: { fontSize: 18, fontWeight: '700', color: theme.text },
  body: { fontSize: 16, lineHeight: 25, color: theme.text },
  bold: { fontWeight: '700' },
  code: { backgroundColor: theme.surface3, padding: 12, borderRadius: 10 },
  mono: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 14, color: theme.primary },
  meta: { color: theme.muted },
  error: { color: theme.amber },
});
