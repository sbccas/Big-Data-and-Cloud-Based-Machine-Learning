# Academic Content Authoring Standard (`docs/CONTENT_AUTHORING_STANDARD.md`)

## 1. Canonical File Format & Frontmatter

Every canonical lesson lives in `2_Lecture_Notes/Unit-<N>/<TopicID>_<Title>.md` and begins with validated YAML frontmatter:

```yaml
---
id: "1.1"
slug: "unit-1/1-1-introduction-to-cloud-computing"
unit: 1
unitTitle: "Cloud Platforms and Big Data Storage"
topicGroup: "1.1 Introduction to Cloud Computing"
title: "Introduction to Cloud Computing"
subtopics: ["1.1.1", "1.1.2", "1.1.3"]
courseOutcomes: ["CO1"]
functionsCovered: []
prerequisites: ["Subject 505: Big Data 3Vs and local Python/Pandas fundamentals"]
estimatedMinutes: 35
status: "technically_verified"
facultyApproved: false
author: "CloudML Lab Curriculum Team"
---
```

## 2. Required Lesson Sections

1. Official unit, topic group, and subtopic identifiers.
2. Syllabus mapping & Course Outcome alignment.
3. Learning objectives (measurable Bloom's verbs).
4. Prerequisite knowledge (linking cleanly from Semester V Subject 505).
5. Concept introduction grounded in practical data science scenarios.
6. Comprehensive technical explanation (clear undergraduate English; explain every new term on first use; explicitly mark supplementary concepts like IaaS/PaaS/SaaS or object storage internals as supporting context).
7. Real-world examples.
8. Diagrams / architecture illustrations (Mermaid or structured visual tables).
9. Comparison tables where helpful.
10. Syntax and function explanations (signature, key parameters, return type, exceptions).
11. Runnable Python examples (verified locally; cloud-only commands clearly labeled).
12. Verified expected outputs (actual observed outputs—never fabricated).
13. Step-by-step code explanations.
14. Common mistakes and debugging guidance.
15. Examination-oriented important points (VNSGU theory & practical focus).
16. Short-answer questions (2–3 marks style).
17. Long-answer questions (5–7 marks style).
18. Viva questions with concise model answers.
19. Practice activities.
20. References and further reading (citing official syllabus textbooks and vendor documentation).

## 3. Lifecycle Status Definitions

- `planned`: Defined in syllabus matrix; authoring not started.
- `in_development`: Draft in progress.
- `implemented`: Complete draft written.
- `technically_verified`: Code/examples tested, schema validated, build verified.
- `awaiting_academic_review`: Ready for Asst. Prof. Hitesh P. Patel and ChatGPT review.
- `faculty_approved`: Explicitly approved by faculty owner (`facultyApproved: true`).
- `published`: Deployed in production GitHub Pages build.
