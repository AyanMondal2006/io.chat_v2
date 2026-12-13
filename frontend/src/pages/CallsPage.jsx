import Section from "../components/Section.jsx";
import EntryList from "../components/EntryList.jsx";
export default function CallsPage() {
  return (
    <Section title="Calls">
      <EntryList
        kind="call"
        empty="Your joined calls will appear here. Start a call from a conversation."
      />
    </Section>
  );
}
